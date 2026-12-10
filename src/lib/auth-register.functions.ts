import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { normalizePhoneNumber } from "./whatsapp-phone";
import { sendWelcomeRegistrationNow } from "./moatmt.server";

const RegisterInputSchema = z.object({
  full_name: z.string().trim().min(2, "الاسم قصير جداً").max(100),
  email: z.string().trim().email("بريد إلكتروني غير صحيح").max(255),
  phone: z.string().trim().min(8, "رقم الجوال غير صحيح").max(24),
  password: z.string().min(8, "كلمة المرور يجب ألا تقل عن 8 أحرف").max(72),
});

function getPhoneSuffix9(raw: string): string {
  const digits = normalizePhoneNumber(raw || "").replace(/\D/g, "");
  return digits.length >= 9 ? digits.slice(-9) : digits;
}

export type RegisterCustomerResult =
  | { ok: true; userId: string }
  | { ok: false; code: "EMAIL_EXISTS" | "PHONE_EXISTS" | "WEAK_PASSWORD" | "ERROR"; message: string };

/**
 * إنشاء حساب عميل جديد على الخادم مع:
 * 1. منع التسجيل ببريد إلكتروني موجود مسبقاً (عميل أو أدمن)
 * 2. منع التسجيل برقم جوال مرتبط بحساب موجود مسبقاً
 * 3. تفعيل الحساب مباشرة (email_confirm: true) للسماح بتسجيل الدخول التلقائي الفوري
 * 4. حفظ رقم الجوال و user_id بدقة في public.profiles لضمان عمل بوت الترحيب
 */
export const registerCustomerAccount = createServerFn({ method: "POST" })
  .validator((input: unknown) => RegisterInputSchema.parse(input))
  .handler(async ({ data }): Promise<RegisterCustomerResult> => {
    const email = data.email.trim().toLowerCase();
    const fullName = data.full_name.trim();
    const phone = data.phone.trim();
    const phoneSuffix9 = getPhoneSuffix9(phone);

    // 1. فحص تكرار البريد الإلكتروني في admin_users و profiles
    const [{ data: existingAdmin }, { data: existingProfileByEmail }] = await Promise.all([
      supabaseAdmin
        .from("admin_users")
        .select("id")
        .ilike("email", email)
        .limit(1),
      supabaseAdmin
        .from("profiles")
        .select("id")
        .ilike("email", email)
        .limit(1),
    ]);

    if (
      (Array.isArray(existingAdmin) && existingAdmin.length > 0) ||
      (Array.isArray(existingProfileByEmail) && existingProfileByEmail.length > 0)
    ) {
      return {
        ok: false,
        code: "EMAIL_EXISTS",
        message: "هذا البريد الإلكتروني مسجَّل لدينا مسبقاً. يرجى تسجيل الدخول أو استعادة كلمة المرور.",
      };
    }

    // 2. فحص تكرار رقم الجوال في profiles (بآخر 9 أرقام لمنع التحايل بصيغ مختلفة مثل 05 و +9665)
    if (phoneSuffix9.length >= 8) {
      const { data: existingProfileByPhone } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .ilike("phone", `%${phoneSuffix9}`)
        .limit(1);

      if (Array.isArray(existingProfileByPhone) && existingProfileByPhone.length > 0) {
        return {
          ok: false,
          code: "PHONE_EXISTS",
          message: "رقم الجوال هذا مرتبط بحساب مسجَّل لدينا مسبقاً. يرجى تسجيل الدخول أو استعادة كلمة المرور.",
        };
      }
    }

    // 3. إنشاء الحساب عبر Admin API مع تفعيل البريد تلقائياً للدخول الفوري
    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: data.password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
        phone,
      },
    });

    if (createErr || !created?.user?.id) {
      const msg = (createErr?.message || "").toLowerCase();
      if (
        msg.includes("already") ||
        msg.includes("registered") ||
        msg.includes("exists") ||
        msg.includes("duplicate")
      ) {
        return {
          ok: false,
          code: "EMAIL_EXISTS",
          message: "هذا البريد الإلكتروني مسجَّل لدينا مسبقاً. يرجى تسجيل الدخول أو استعادة كلمة المرور.",
        };
      }
      if (msg.includes("weak") || msg.includes("password")) {
        return {
          ok: false,
          code: "WEAK_PASSWORD",
          message: "كلمة المرور ضعيفة. اختر كلمة أقوى (8 أحرف على الأقل مع أرقام).",
        };
      }
      console.error("[registerCustomerAccount] createUser error:", createErr);
      return {
        ok: false,
        code: "ERROR",
        message: createErr?.message || "تعذّر إنشاء الحساب حالياً. حاول مرّة أخرى.",
      };
    }

    const userId = created.user.id;

    // 4. حفظ بيانات العميل كاملة في public.profiles (id و user_id و phone و full_name و email)
    try {
      await supabaseAdmin.from("profiles").upsert(
        {
          id: userId,
          user_id: userId,
          full_name: fullName,
          phone,
          email,
          role: "user",
        },
        { onConflict: "id" },
      );
    } catch (profErr) {
      console.warn("[registerCustomerAccount] profile upsert warning:", profErr);
    }

    // 5. إرسال رسالة الترحيب على واتساب فوراً بمجرد التسجيل (مع ضمان عدم التكرار ومنع إرسالها لمن لديه طلب)
    try {
      await sendWelcomeRegistrationNow({
        userId,
        phone,
        email,
        discountCode: "KSA10",
      });
    } catch (welcomeErr) {
      console.warn("[registerCustomerAccount] instant welcome warning:", welcomeErr);
    }

    return { ok: true, userId };
  });
