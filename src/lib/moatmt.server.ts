/**
 * وحدة تكامل WhatsApp الرسمية عبر منصة مؤتمت (Moatmt.ai) — Server-only
 * متجر ديوان البث (Shahid-Store)
 *
 * التوثيق: منصة مؤتمت لإدارة وتخصيص محادثات الواتساب وروبوتات الذكاء الاصطناعي
 * تعمل هذه الوحدة بأمان تام على الخادم وتتخطى الإرسال بسلاسة دون التسبب في أي تعطيل
 * لمسارات الشراء أو التسليم إذا لم تكن المفاتيح مضبوطة بعد.
 */

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { STORE_ID } from "./store-config";
import { normalizePhoneNumber } from "./whatsapp-phone";
import { buildOrderMessage, getWhatsappTemplateImage } from "./whatsapp-templates";

export type WhatsappLogType =
  | "confirmation"
  | "credentials"
  | "order_received"
  | "abandoned_recovery"
  | "abandoned_discount"
  | "review_request"
  | "welcome_registration"
  | "manual";

export interface MoatmtResponse {
  ok: boolean;
  id?: string;
  status?: string;
  httpStatus?: number;
  error?: string;
  raw?: unknown;
}

/* =========================================================================
   مصدر الحقيقة الوحيد: جدول whatsapp_logs مع قفل ذري على مستوى PostgreSQL
   ========================================================================= */

function isMissingWhatsappLogsTableError(error: any): boolean {
  const code = String(error?.code || "");
  const msg = String(error?.message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    (msg.includes("whatsapp_logs") && (msg.includes("does not exist") || msg.includes("not found")))
  );
}

function isUniqueViolationError(error: any): boolean {
  const code = String(error?.code || "");
  const msg = String(error?.message || "").toLowerCase();
  return code === "23505" || msg.includes("duplicate key") || msg.includes("unique constraint");
}

function getPhoneSuffix9(rawPhone: string): string {
  const digits = normalizePhoneNumber(rawPhone || "").replace(/\D/g, "");
  return digits.length >= 9 ? digits.slice(-9) : digits;
}

export async function claimWhatsappLog(params: {
  orderId: string;
  phone: string;
  type: WhatsappLogType;
}): Promise<{ claimed: true; tableMissing?: boolean } | { claimed: false; reason: "duplicate" | "db_error" }> {
  const cleanPhone = normalizePhoneNumber(params.phone || "") || params.phone;
  const nowIso = new Date().toISOString();

  const { error } = await (supabaseAdmin as any)
    .from("whatsapp_logs")
    .insert({
      store_id: STORE_ID,
      order_id: params.orderId,
      phone: cleanPhone,
      type: params.type,
      status: "pending",
      sent_at: nowIso,
    });

  if (!error) return { claimed: true };
  if (isUniqueViolationError(error)) return { claimed: false, reason: "duplicate" };

  if (isMissingWhatsappLogsTableError(error)) {
    console.error("[whatsapp_logs] Table does not exist yet! Run migration 20261210000000_create_whatsapp_logs.sql");
    return { claimed: true, tableMissing: true };
  }

  console.warn(`[claimWhatsappLog] DB error for order=${params.orderId} type=${params.type}:`, error);
  return { claimed: false, reason: "db_error" };
}

export async function updateWhatsappLogStatus(params: {
  orderId: string;
  type: WhatsappLogType;
  status: "sent" | "failed" | "skipped";
  providerMsgId?: string;
  errorMessage?: string;
}): Promise<void> {
  try {
    const { error } = await (supabaseAdmin as any)
      .from("whatsapp_logs")
      .update({
        status: params.status,
        provider_msg_id: params.providerMsgId || null,
        error_message: params.errorMessage || null,
        sent_at: new Date().toISOString(),
      })
      .eq("store_id", STORE_ID)
      .eq("order_id", params.orderId)
      .eq("type", params.type);

    if (error && !isMissingWhatsappLogsTableError(error)) {
      console.warn("[updateWhatsappLogStatus] DB update warning:", error);
    }
  } catch (e) {
    console.warn("[updateWhatsappLogStatus] Exception:", e);
  }
}

export async function releaseWhatsappLog(orderId: string, type: WhatsappLogType): Promise<void> {
  try {
    await (supabaseAdmin as any)
      .from("whatsapp_logs")
      .delete()
      .eq("store_id", STORE_ID)
      .eq("order_id", orderId)
      .eq("type", type)
      .eq("status", "pending");
  } catch (e) {
    console.warn("[releaseWhatsappLog] Exception:", e);
  }
}

export async function hasRecentMarketingLogForPhone(
  rawPhone: string,
  types: WhatsappLogType[],
  hoursBack: number,
): Promise<boolean> {
  const suffix9 = getPhoneSuffix9(rawPhone);
  if (suffix9.length < 8) return false;

  const sinceIso = new Date(Date.now() - hoursBack * 60 * 60 * 1000).toISOString();
  const { data, error } = await (supabaseAdmin as any)
    .from("whatsapp_logs")
    .select("id")
    .eq("store_id", STORE_ID)
    .in("type", types)
    .in("status", ["pending", "sent"])
    .ilike("phone", `%${suffix9}`)
    .gte("sent_at", sinceIso)
    .limit(1);

  if (error) return false;
  return Array.isArray(data) && data.length > 0;
}

export async function hasOrderWhatsappLog(
  orderId: string,
  types: WhatsappLogType[],
): Promise<boolean> {
  const { data, error } = await (supabaseAdmin as any)
    .from("whatsapp_logs")
    .select("id")
    .eq("store_id", STORE_ID)
    .eq("order_id", orderId)
    .in("type", types)
    .limit(1);

  if (error) return false;
  return Array.isArray(data) && data.length > 0;
}

/**
 * حجز ذري لرسالة غير مرتبطة بطلب (مثل الرسالة الترحيبية بعد التسجيل)
 * يعتمد على الفهرس الفريد الجزئي UNIQUE (store_id, phone, type) WHERE order_id IS NULL
 * بحيث لا يمكن إرسال الرسالة الترحيبية لنفس الرقم أكثر من مرة واحدة أبداً.
 */
export async function claimPhoneWhatsappLog(params: {
  phone: string;
  type: WhatsappLogType;
}): Promise<{ claimed: true; tableMissing?: boolean } | { claimed: false; reason: "duplicate" | "db_error" }> {
  const cleanPhone = normalizePhoneNumber(params.phone || "") || params.phone;
  const nowIso = new Date().toISOString();

  const { error } = await (supabaseAdmin as any)
    .from("whatsapp_logs")
    .insert({
      store_id: STORE_ID,
      order_id: null,
      phone: cleanPhone,
      type: params.type,
      status: "pending",
      sent_at: nowIso,
    });

  if (!error) return { claimed: true };
  if (isUniqueViolationError(error)) return { claimed: false, reason: "duplicate" };
  if (isMissingWhatsappLogsTableError(error)) {
    console.error("[whatsapp_logs] Table missing for phone log");
    return { claimed: true, tableMissing: true };
  }

  console.warn(`[claimPhoneWhatsappLog] DB error for phone=${cleanPhone} type=${params.type}:`, error);
  return { claimed: false, reason: "db_error" };
}

export async function updatePhoneWhatsappLogStatus(params: {
  phone: string;
  type: WhatsappLogType;
  status: "sent" | "failed" | "skipped";
  providerMsgId?: string;
  errorMessage?: string;
}): Promise<void> {
  const cleanPhone = normalizePhoneNumber(params.phone || "") || params.phone;
  try {
    await (supabaseAdmin as any)
      .from("whatsapp_logs")
      .update({
        status: params.status,
        provider_msg_id: params.providerMsgId || null,
        error_message: params.errorMessage || null,
        sent_at: new Date().toISOString(),
      })
      .eq("store_id", STORE_ID)
      .is("order_id", null)
      .eq("phone", cleanPhone)
      .eq("type", params.type);
  } catch (e) {
    console.warn("[updatePhoneWhatsappLogStatus] Exception:", e);
  }
}

function hasLegacyMarkerInNotes(notes: string | null | undefined, markers: string[]): boolean {
  if (!notes) return false;
  return markers.some((m) => notes.includes(m));
}

function hasLegacyFlagInItems(items: unknown, key: string): boolean {
  return Array.isArray(items) && items.some((it: any) => it && it[key] === true);
}

const DEFAULT_STORE_NAME = "ديوان البث";
const DEFAULT_STORE_URL = process.env.STORE_URL || "https://ksa-tv.com";

/**
 * جلب إعدادات منصة مؤتمت (المفاتيح وروابط الربط)
 * تدعم القراءة من متغيرات البيئة (Cloudflare Secrets) أو من جدول إعدادات المتجر (store_settings)
 */
export async function getMoatmtConfig(): Promise<{
  apiKey: string;
  instanceId: string;
  baseUrl: string;
  sendUrl?: string;
}> {
  let apiKey = (
    process.env.MOATMT_API_KEY ||
    process.env.MOATMT_ACCESS_TOKEN ||
    process.env.moatmt_api_key ||
    ""
  ).trim();
  let instanceId = (
    process.env.MOATMT_INSTANCE_ID ||
    process.env.INSTANCE_ID ||
    process.env.instance_id ||
    process.env.moatmt_instance_id ||
    ""
  ).trim();
  let baseUrl = (process.env.MOATMT_BASE_URL || "https://moatmt.ai").trim().replace(/\/+$/, "");
  let sendUrl = (process.env.MOATMT_SEND_URL || "").trim();

  // فحص قاعدة البيانات إذا لم تكن المتغيرات معينة في البيئة
  if (!apiKey || !instanceId) {
    try {
      const { data: rows } = await supabaseAdmin
        .from("store_settings")
        .select("key, value")
        .in("key", ["moatmt_api_key", "moatmt_instance_id", "moatmt_base_url", "payment_settings"]);

      const map = new Map((rows || []).map((r) => [r.key, r.value]));

      if (!apiKey && map.get("moatmt_api_key")) apiKey = String(map.get("moatmt_api_key")).trim();
      if (!instanceId && map.get("moatmt_instance_id")) instanceId = String(map.get("moatmt_instance_id")).trim();
      if (map.get("moatmt_base_url")) baseUrl = String(map.get("moatmt_base_url")).trim().replace(/\/+$/, "");

      const psRow = map.get("payment_settings");
      if (psRow) {
        try {
          const ps = JSON.parse(psRow);
          if (!apiKey && ps.moatmt_api_key) apiKey = String(ps.moatmt_api_key).trim();
          if (!instanceId && ps.moatmt_instance_id) instanceId = String(ps.moatmt_instance_id).trim();
          if (ps.moatmt_base_url) baseUrl = String(ps.moatmt_base_url).trim().replace(/\/+$/, "");
        } catch {}
      }
    } catch (e) {
      console.warn("[Moatmt] Failed reading settings from DB, using env fallback:", e);
    }
  }

  return { apiKey, instanceId, baseUrl, sendUrl };
}

/**
 * جلب قائمة أرقام هواتف الإدارة والموظفين المسؤولة عن استقبال إشعارات الطلبات الجديدة
 */
export async function getAdminPhonesAsync(): Promise<string[]> {
  try {
    const { data: kvData } = await supabaseAdmin
      .from("store_settings")
      .select("value")
      .eq("key", "moatmt_admin_phones")
      .maybeSingle();

    if (kvData?.value && typeof kvData.value === "string") {
      const dbPhones = kvData.value
        .split(",")
        .map((p) => normalizePhoneNumber(p.trim()))
        .filter((p) => p.length >= 8);
      if (dbPhones.length > 0) return dbPhones;
    }

    const { data: oldKvData } = await supabaseAdmin
      .from("store_settings")
      .select("value")
      .eq("key", "cartat_admin_phones")
      .maybeSingle();

    if (oldKvData?.value && typeof oldKvData.value === "string") {
      const dbPhones = oldKvData.value
        .split(",")
        .map((p) => normalizePhoneNumber(p.trim()))
        .filter((p) => p.length >= 8);
      if (dbPhones.length > 0) return dbPhones;
    }
  } catch (e) {
    console.warn("[Moatmt] database read admin phones error:", e);
  }

  const envVal =
    process.env.ADMIN_NOTIFY_PHONES ||
    process.env.ADMIN_NOTIFY_PHONE ||
    process.env.MOATMT_ADMIN_PHONES ||
    process.env.MOATMT_ADMIN_PHONE ||
    process.env.CARTAT_ADMIN_PHONES ||
    "966500451602"; // الرقم الافتراضي لإدارة متجر ديوان البث

  return envVal
    .split(",")
    .map((p) => normalizePhoneNumber(p.trim()))
    .filter((p) => p.length >= 8);
}

/**
 * إرسال رسالة نصية أو وسائط عبر منصة مؤتمت (Moatmt.ai)
 */
export async function sendMoatmtMessage(
  phone: string,
  message: string,
  mediaUrl?: string,
): Promise<MoatmtResponse> {
  const config = await getMoatmtConfig();
  const normalizedPhone = normalizePhoneNumber(phone);

  if (!config.apiKey) {
    console.log(
      "[Moatmt] Skipped WhatsApp message: MOATMT_API_KEY not configured yet.",
    );
    return { ok: false, error: "MOATMT_API_KEY_NOT_CONFIGURED" };
  }

  if (!normalizedPhone || normalizedPhone.length < 8) {
    console.log("[Moatmt] Skipped sending WhatsApp: Invalid phone number:", phone);
    return { ok: false, error: "Invalid phone number" };
  }

  // بناء حمولة الرسالة المتوافقة مع بوابات الواتساب ومؤتمت (Moatmt API)
  const payload: Record<string, unknown> = {
    access_token: config.apiKey,
    recipient: normalizedPhone,
    number: normalizedPhone,
    phone: normalizedPhone,
    message,
    caption: message,
    type: mediaUrl ? "media" : "text",
  };

  if (config.instanceId) {
    payload.instance_id = config.instanceId;
    payload.instance = config.instanceId;
  }

  if (mediaUrl) {
    payload.media_url = mediaUrl;
    payload.url = mediaUrl;
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${config.apiKey}`,
    "x-api-key": config.apiKey,
  };

  if (config.instanceId) {
    headers["x-instance-id"] = config.instanceId;
  }

  // تحديد الرابط المناسب (دعم الرابط المخصص أو الرابط الرسمي لمؤتمت https://moatmt.ai/api/send)
  const tokenParam = encodeURIComponent(config.apiKey);
  const targetEndpoints = config.sendUrl
    ? [config.sendUrl]
    : mediaUrl
      ? [
          `${config.baseUrl}/api/send?access_token=${tokenParam}`,
          `${config.baseUrl}/api/send`,
          `${config.baseUrl}/message/media`,
          `${config.baseUrl}/v1/messages/send`,
          `${config.baseUrl}/send`,
        ]
      : [
          `${config.baseUrl}/api/send?access_token=${tokenParam}`,
          `${config.baseUrl}/api/send`,
          `${config.baseUrl}/message/text`,
          `${config.baseUrl}/v1/messages/send`,
          `${config.baseUrl}/send`,
        ];

  let lastError = "";

  for (const endpoint of targetEndpoints) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as any;
      if (res.ok) {
        return {
          ok: true,
          id: data.id || data.message_id || data.msgId,
          status: data.status || "sent",
          raw: data,
        };
      }

      // إذا كان الخطأ 404 والمسار ليس الأخير، نجرب المسار التالي
      if (res.status === 404 && targetEndpoints.indexOf(endpoint) < targetEndpoints.length - 1) {
        continue;
      }

      lastError = data.message || data.error || `HTTP ${res.status}`;
      return { ok: false, error: lastError, raw: data };
    } catch (err: any) {
      lastError = err?.message || "Connection error";
    }
  }

  console.warn("[Moatmt] sendMoatmtMessage failed:", lastError);
  return { ok: false, error: lastError };
}

/* =========================================================================
   قوالب ودوال الأعمال الرسمية لمتجر ديوان البث (Business Actions)
   ========================================================================= */

/**
 * 1. إرسال تأكيد استلام الطلب وتأكيد الدفع للعميل فور نجاح عملية الدفع
 */
export async function sendOrderConfirmation(params: {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  productName?: string;
  total?: number;
  timeEstimate?: string;
}): Promise<MoatmtResponse> {
  if (!params.customerPhone) return { ok: false, error: "No customer phone" };

  const message = buildOrderMessage("confirmation", {
    customer_name: params.customerName,
    order_number: params.orderNumber,
    product_name: params.productName,
    total: params.total,
    time_estimate: params.timeEstimate,
  });

  const mediaUrl = getWhatsappTemplateImage("confirmation");
  return sendMoatmtMessage(params.customerPhone, message, mediaUrl);
}

/**
 * 2. إرسال بيانات الاشتراك والتفعيل للعميل فور قيام الإدارة بتسليم الطلب
 */
export async function sendSubscriptionCredentials(params: {
  customerName: string;
  customerPhone: string;
  orderNumber: string;
  productName?: string;
  username: string;
  password?: string;
  url?: string;
}): Promise<MoatmtResponse> {
  if (!params.customerPhone) return { ok: false, error: "No customer phone" };

  const message = buildOrderMessage("credentials", {
    customer_name: params.customerName,
    order_number: params.orderNumber,
    product_name: params.productName,
    username: params.username,
    password: params.password,
    url: params.url,
  });

  return sendMoatmtMessage(params.customerPhone, message);
}

/**
 * 3. إشعار الموظفين / الإدارة فور وجود طلب مدفوع جديد
 */
export async function notifyStaffNewOrder(params: {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  total: number;
  productName: string;
  paymentMethod: string;
}): Promise<{ ok: boolean; results: MoatmtResponse[] }> {
  const adminPhones = await getAdminPhonesAsync();
  if (adminPhones.length === 0) {
    console.log("[Moatmt] No admin phones configured. Staff alert skipped.");
    return { ok: false, results: [] };
  }

  const alertMsg = [
    `🔔 إشعار طلب جديد مدفوع! - ${DEFAULT_STORE_NAME}`,
    "────────────────────",
    `📦 رقم الطلب: #${params.orderNumber}`,
    `👤 العميل: ${params.customerName}`,
    `📱 الجوال: ${params.customerPhone}`,
    params.customerEmail ? `✉️ البريد: ${params.customerEmail}` : "",
    `🛒 المنتج: ${params.productName}`,
    `💰 الإجمالي: ${params.total} ر.س`,
    `💳 طريقة الدفع: ${params.paymentMethod}`,
    "────────────────────",
    `🔗 لوحة الإدارة: ${DEFAULT_STORE_URL}/admin/orders`,
  ]
    .filter(Boolean)
    .join("\n");

  const results: MoatmtResponse[] = [];
  for (const phone of adminPhones) {
    try {
      const res = await sendMoatmtMessage(phone, alertMsg);
      results.push(res);
    } catch (e: any) {
      results.push({ ok: false, error: e?.message });
    }
  }

  return { ok: results.some((r) => r.ok), results };
}

/**
 * 4. إرسال تذكير بالسلة المتروكة مع كود خصم للعميل
 */
export async function sendAbandonedCartReminder(params: {
  customerName: string;
  customerPhone: string;
  productName?: string;
  productSlug?: string;
  total?: number;
  discountCode?: string;
  discountPercent?: number;
  recoveryUrl?: string;
}): Promise<MoatmtResponse> {
  if (!params.customerPhone) return { ok: false, error: "No customer phone" };

  const message = buildOrderMessage("abandoned_recovery", {
    customer_name: params.customerName,
    product_name: params.productName,
    product_slug: params.productSlug,
    total: params.total,
    discount_code: params.discountCode || "DIWAN10",
    discount_percent: params.discountPercent || 10,
    url: params.recoveryUrl,
  });

  const mediaUrl = getWhatsappTemplateImage("abandoned_recovery");
  return sendMoatmtMessage(params.customerPhone, message, mediaUrl);
}

/**
 * 5. إرسال طلب تقييم الخدمة للعميل مع رابط تقييم المنتج
 */
export async function sendOrderReviewRequest(params: {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  productName?: string;
  productSlug?: string;
}): Promise<MoatmtResponse> {
  if (!params.customerPhone) return { ok: false, error: "No customer phone" };

  const message = buildOrderMessage("review_request", {
    customer_name: params.customerName,
    order_number: params.orderNumber,
    product_name: params.productName,
    product_slug: params.productSlug,
  });

  const mediaUrl = getWhatsappTemplateImage("review_request");
  return sendMoatmtMessage(params.customerPhone, message, mediaUrl);
}

/* =========================================================================
   محرك المعالجة التلقائية للسلات المتروكة وطلبات التقييم (Cron Engine)
   ========================================================================= */

/**
 * جلب وقت الانتظار للسلات المتروكة بالدقائق (يقرأ عدد الساعات من الإعدادات أولاً)
 */
export async function getAbandonedCartDelayMinutes(): Promise<number> {
  try {
    const { data: rows } = await supabaseAdmin
      .from("store_settings")
      .select("key, value")
      .in("key", [
        "moatmt_abandoned_delay_hours",
        "moatmt_abandoned_delay_minutes",
        "cartat_abandoned_delay_minutes",
      ]);

    const map = new Map((rows || []).map((r) => [r.key, r.value]));

    // 1. الأولوية لحقل الساعات المحدد من لوحة التحكم
    const hoursVal = map.get("moatmt_abandoned_delay_hours");
    if (hoursVal && !isNaN(Number(hoursVal)) && Number(hoursVal) > 0) {
      return Math.round(Number(hoursVal) * 60);
    }

    // 2. التحقق من حقل الدقائق كـ Fallback
    const minVal =
      map.get("moatmt_abandoned_delay_minutes") || map.get("cartat_abandoned_delay_minutes");
    if (minVal && !isNaN(Number(minVal)) && Number(minVal) > 0) {
      return Number(minVal);
    }
  } catch (e) {
    console.warn("[getAbandonedCartDelayMinutes] db read error:", e);
  }
  return 60; // افتراضياً ساعة واحدة (60 دقيقة)
}

/**
 * جلب رابط الصورة المخصصة لرسالة السلة المتروكة
 */
export async function getAbandonedCustomImageUrl(): Promise<string> {
  try {
    const { data } = await supabaseAdmin
      .from("store_settings")
      .select("value")
      .in("key", ["moatmt_abandoned_image_url", "cartat_abandoned_image_url"])
      .maybeSingle();

    if (data?.value && typeof data.value === "string" && data.value.startsWith("http")) {
      return data.value.trim();
    }
  } catch (e) {
    console.warn("[getAbandonedCustomImageUrl] db read error:", e);
  }
  return "https://ksa-tv.com/images/abandoned-orders.png";
}

/**
 * جلب كود الخصم ونسبته المخصصة للسلات المتروكة من إعدادات المتجر
 */
export async function getAbandonedDiscountConfig(): Promise<{ code: string; percent: number }> {
  let code = "DIWAN10";
  let percent = 10;
  try {
    const { data: rows } = await supabaseAdmin
      .from("store_settings")
      .select("key, value")
      .in("key", ["moatmt_discount_code", "moatmt_discount_percent"]);

    const map = new Map((rows || []).map((r) => [r.key, r.value]));
    if (map.get("moatmt_discount_code")) {
      code = map.get("moatmt_discount_code")!.trim().toUpperCase();
    }
    if (map.get("moatmt_discount_percent") && !isNaN(Number(map.get("moatmt_discount_percent")))) {
      percent = Number(map.get("moatmt_discount_percent"));
    }
  } catch (e) {
    console.warn("[getAbandonedDiscountConfig] db read error:", e);
  }
  return { code, percent };
}

/**
 * جلب وقت الانتظار لطلب التقييم بالدقائق (يقرأ عدد الساعات من الإعدادات أولاً)
 */
export async function getReviewRequestDelayMinutes(): Promise<number> {
  try {
    const { data: rows } = await supabaseAdmin
      .from("store_settings")
      .select("key, value")
      .in("key", [
        "moatmt_review_delay_hours",
        "moatmt_review_delay_minutes",
        "cartat_review_delay_minutes",
      ]);

    const map = new Map((rows || []).map((r) => [r.key, r.value]));

    const hoursVal = map.get("moatmt_review_delay_hours");
    if (hoursVal && !isNaN(Number(hoursVal)) && Number(hoursVal) > 0) {
      return Math.round(Number(hoursVal) * 60);
    }

    const minVal =
      map.get("moatmt_review_delay_minutes") || map.get("cartat_review_delay_minutes");
    if (minVal && !isNaN(Number(minVal)) && Number(minVal) > 0) {
      return Number(minVal);
    }
  } catch (e) {
    console.warn("[getReviewRequestDelayMinutes] db read error:", e);
  }
  return 120; // ساعتان افتراضياً
}

/**
 * جلب رابط الصورة المخصصة لرسالة طلب التقييم
 */
export async function getReviewCustomImageUrl(): Promise<string | undefined> {
  try {
    const { data } = await supabaseAdmin
      .from("store_settings")
      .select("value")
      .in("key", ["moatmt_review_image_url", "cartat_review_image_url"])
      .maybeSingle();

    if (data?.value && typeof data.value === "string" && data.value.startsWith("http")) {
      return data.value.trim();
    }
  } catch (e) {
    console.warn("[getReviewCustomImageUrl] db read error:", e);
  }
  return "https://ksa-tv.com/images/review-banner.png";
}

/**
 * 6. معالجة واسترجاع السلات المتروكة تلقائياً بالاعتماد الحصري على جدول whatsapp_logs
 * — لا يكتب شيئاً داخل orders.notes أو orders.items
 * — يمنع التكرار عبر UNIQUE (order_id, type) + تهدئة 72 ساعة لنفس رقم الجوال + تخطي من أتم الدفع لاحقاً
 */
export async function processAbandonedCartsAutomatic(options?: {
  minMinutes?: number;
  maxHours?: number;
  limit?: number;
}): Promise<{ processed: number; sent: number; skipped: number; errors: number }> {
  const minMin = options?.minMinutes ?? (await getAbandonedCartDelayMinutes());
  const maxH = options?.maxHours ?? 24;
  const maxLimit = options?.limit ?? 15;

  const minCutoff = new Date(Date.now() - minMin * 60 * 1000).toISOString();
  const maxCutoff = new Date(Date.now() - maxH * 60 * 60 * 1000).toISOString();
  const paidLookbackSince = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString();

  const ONLINE_PAYMENT_METHODS = [
    "card",
    "edfapay",
    "ngenius",
    "network_international",
    "credit_card",
    "tabby",
    "tamara",
    "apple_pay",
    "mada",
  ];

  const LEGACY_ABANDONED_MARKERS = [
    "abandoned_recovery",
    "abandoned_discount",
    "abandoned_auto_sent",
    "abandoned_skipped_paid",
    "abandoned_skipped_dedup",
  ];

  try {
    const { data: candidates, error } = await supabaseAdmin
      .from("orders")
      .select("id, order_number, customer_name, customer_phone, total, items, notes, status, created_at, payment_method")
      .eq("store_id", STORE_ID)
      .in("status", ["pending", "initiated", "payment_failed", "cancelled"])
      .in("payment_method", ONLINE_PAYMENT_METHODS)
      .lte("created_at", minCutoff)
      .gte("created_at", maxCutoff)
      .order("created_at", { ascending: false })
      .limit(maxLimit * 2);

    if (error || !candidates) {
      console.warn("[processAbandonedCartsAutomatic] Query error:", error);
      return { processed: 0, sent: 0, skipped: 0, errors: 0 };
    }

    let sent = 0;
    let skipped = 0;
    let errors = 0;

    const discountCfg = await getAbandonedDiscountConfig();
    const customImageUrl = await getAbandonedCustomImageUrl();

    for (const order of candidates) {
      if (sent >= maxLimit) break;

      const cleanPhone = normalizePhoneNumber(order.customer_phone || "");
      const phoneSuffix9 = getPhoneSuffix9(order.customer_phone || "");
      if (!cleanPhone || phoneSuffix9.length < 8) {
        skipped++;
        continue;
      }

      if (
        hasLegacyMarkerInNotes(order.notes, LEGACY_ABANDONED_MARKERS) ||
        hasLegacyFlagInItems(order.items, "abandoned_sent")
      ) {
        skipped++;
        continue;
      }

      const alreadyLogged = await hasOrderWhatsappLog(order.id, [
        "abandoned_recovery",
        "abandoned_discount",
      ]);
      if (alreadyLogged) {
        skipped++;
        continue;
      }

      // فحص استباقي لدى بوابات الدفع للتأكد هل تم سداد الطلب بالفعل
      let wasActuallyPaid = false;
      const orderMethod = order.payment_method;

      if (orderMethod === "ngenius" || orderMethod === "network_international") {
        try {
          const itemsArr = Array.isArray(order.items) ? order.items : [];
          let ngeniusRef = (itemsArr[0] as any)?.ngenius_ref || null;
          if (!ngeniusRef) {
            const { data: tx } = await supabaseAdmin
              .from("payment_transactions")
              .select("provider_order_id")
              .eq("order_id", order.id)
              .maybeSingle();
            if (tx?.provider_order_id) ngeniusRef = tx.provider_order_id;
          }
          if (ngeniusRef) {
            const { fetchNGeniusOrderStatus, fulfillSuccessfulOrder } = await import("./ngenius.server");
            const check = await fetchNGeniusOrderStatus(ngeniusRef);
            if (check.ok && check.status === "success") {
              await fulfillSuccessfulOrder(order.id, "ngenius");
              wasActuallyPaid = true;
            }
          }
        } catch {}
      } else if (orderMethod === "edfapay" || orderMethod === "card") {
        try {
          const { fetchPaymentStatus } = await import("./edfapay.server");
          const { fulfillSuccessfulOrder } = await import("./ngenius.server");
          const edfaCheck = await fetchPaymentStatus(order.id);
          if (edfaCheck.ok && edfaCheck.status === "success") {
            await fulfillSuccessfulOrder(order.id, "edfapay");
            wasActuallyPaid = true;
          }
        } catch {}
      }

      if (wasActuallyPaid) {
        skipped++;
        continue;
      }

      let skipReason: string | null = null;

      const { data: paidOrders } = await supabaseAdmin
        .from("orders")
        .select("id, created_at")
        .eq("store_id", STORE_ID)
        .in("status", ["paid", "completed", "fulfilled", "processing"])
        .ilike("customer_phone", `%${phoneSuffix9}`)
        .gte("created_at", paidLookbackSince)
        .limit(10);

      if (paidOrders && paidOrders.length > 0) {
        const orderCreatedMs = new Date(order.created_at).getTime();
        const hasPaidAfter = paidOrders.some(
          (po) => po.id !== order.id && new Date(po.created_at).getTime() >= orderCreatedMs - 5 * 60 * 1000,
        );
        if (hasPaidAfter) skipReason = "abandoned_skipped_paid";
      }

      if (!skipReason) {
        const inCooldown = await hasRecentMarketingLogForPhone(
          cleanPhone,
          ["abandoned_recovery", "abandoned_discount"],
          72,
        );
        if (inCooldown) skipReason = "abandoned_skipped_dedup";
      }

      const claim = await claimWhatsappLog({
        orderId: order.id,
        phone: cleanPhone,
        type: "abandoned_recovery",
      });

      if (!claim.claimed) {
        skipped++;
        continue;
      }

      if (skipReason) {
        await updateWhatsappLogStatus({
          orderId: order.id,
          type: "abandoned_recovery",
          status: "skipped",
          errorMessage: skipReason,
        });
        skipped++;
        continue;
      }

      const items = Array.isArray(order.items) ? order.items : [];
      const firstItem = items[0] as any;
      const productName = firstItem?.name_ar || firstItem?.product_name || firstItem?.name;
      const productSlug = firstItem?.product_slug || firstItem?.slug;

      const res = await sendAbandonedCartReminder({
        customerName: order.customer_name,
        customerPhone: order.customer_phone,
        productName,
        productSlug,
        total: Number(order.total) || undefined,
        discountCode: discountCfg.code,
        discountPercent: discountCfg.percent,
        recoveryUrl: productSlug ? `${DEFAULT_STORE_URL}/checkout/${productSlug}` : `${DEFAULT_STORE_URL}/checkout`,
        imageUrl: customImageUrl,
      });

      if (res.ok) {
        sent++;
        await updateWhatsappLogStatus({
          orderId: order.id,
          type: "abandoned_recovery",
          status: "sent",
          providerMsgId: res.id,
        });
        console.log(`[Moatmt Auto] ✅ Sent abandoned reminder to order #${order.order_number}`);
      } else {
        errors++;
        await updateWhatsappLogStatus({
          orderId: order.id,
          type: "abandoned_recovery",
          status: "failed",
          errorMessage: res.error || "send_failed",
        });
      }
    }

    return { processed: candidates.length, sent, skipped, errors };
  } catch (err) {
    console.error("[processAbandonedCartsAutomatic] Exception:", err);
    return { processed: 0, sent: 0, skipped: 0, errors: 0 };
  }
}

/**
 * 7. إرسال طلبات التقييم للعملاء تلقائياً بالاعتماد الحصري على جدول whatsapp_logs
 * — مقيّد بـ created_at خلال آخر 48 ساعة + delivered_at الفعلي لمنع مخاطبة العملاء القدماء
 * — تهدئة 30 يوماً لكل رقم جوال في whatsapp_logs
 */
export async function processAutomaticReviewRequests(options?: {
  delayMinutes?: number;
  maxHours?: number;
  limit?: number;
}): Promise<{ processed: number; sent: number; skipped: number; errors: number }> {
  const delayMin = options?.delayMinutes ?? (await getReviewRequestDelayMinutes());
  const maxOrderAgeHours = Math.min(options?.maxHours ?? 48, 48);
  const maxLimit = options?.limit ?? 15;

  const nowMs = Date.now();
  const minDeliveredMs = nowMs - delayMin * 60 * 1000;
  const maxOrderCreatedIso = new Date(nowMs - maxOrderAgeHours * 60 * 60 * 1000).toISOString();

  const LEGACY_REVIEW_MARKERS = [
    "review_request",
    "review_skipped_dedup",
    "review_skipped_old",
  ];

  try {
    const { data: candidates, error } = await supabaseAdmin
      .from("orders")
      .select("id, order_number, customer_name, customer_phone, items, notes, status, created_at, updated_at")
      .eq("store_id", STORE_ID)
      .in("status", ["completed", "fulfilled"])
      .gte("created_at", maxOrderCreatedIso)
      .order("created_at", { ascending: false })
      .limit(maxLimit * 2);

    if (error || !candidates) {
      return { processed: 0, sent: 0, skipped: 0, errors: 0 };
    }

    let sent = 0;
    let skipped = 0;
    let errors = 0;

    for (const order of candidates) {
      if (sent >= maxLimit) break;

      const cleanPhone = normalizePhoneNumber(order.customer_phone || "");
      const phoneSuffix9 = getPhoneSuffix9(order.customer_phone || "");
      if (!cleanPhone || phoneSuffix9.length < 8) {
        skipped++;
        continue;
      }

      if (
        hasLegacyMarkerInNotes(order.notes, LEGACY_REVIEW_MARKERS) ||
        hasLegacyFlagInItems(order.items, "review_requested")
      ) {
        skipped++;
        continue;
      }

      const items = Array.isArray(order.items) ? order.items : [];
      const firstItem = items[0] as any;
      const deliveredAtStr: string | undefined = firstItem?.delivered_at;
      const referenceTimeStr = deliveredAtStr || order.updated_at || order.created_at;
      const referenceMs = new Date(referenceTimeStr).getTime();
      const createdMs = new Date(order.created_at).getTime();

      if (Number.isNaN(referenceMs) || referenceMs > minDeliveredMs) continue;
      if (!deliveredAtStr && nowMs - createdMs > 24 * 60 * 60 * 1000) {
        skipped++;
        continue;
      }

      const alreadyLogged = await hasOrderWhatsappLog(order.id, ["review_request"]);
      if (alreadyLogged) {
        skipped++;
        continue;
      }

      const inCooldown = await hasRecentMarketingLogForPhone(cleanPhone, ["review_request"], 30 * 24);

      const claim = await claimWhatsappLog({
        orderId: order.id,
        phone: cleanPhone,
        type: "review_request",
      });

      if (!claim.claimed) {
        skipped++;
        continue;
      }

      if (inCooldown) {
        await updateWhatsappLogStatus({
          orderId: order.id,
          type: "review_request",
          status: "skipped",
          errorMessage: "phone_cooldown_30d",
        });
        skipped++;
        continue;
      }

      const productName = firstItem?.name_ar || firstItem?.product_name || firstItem?.name;
      const productSlug = firstItem?.product_slug || firstItem?.slug;

      const res = await sendOrderReviewRequest({
        orderNumber: order.order_number,
        customerName: order.customer_name,
        customerPhone: order.customer_phone,
        productName,
        productSlug,
      });

      if (res.ok) {
        sent++;
        await updateWhatsappLogStatus({
          orderId: order.id,
          type: "review_request",
          status: "sent",
          providerMsgId: res.id,
        });
        console.log(`[Moatmt Auto] ✅ Sent review request to order #${order.order_number}`);
      } else {
        errors++;
        await updateWhatsappLogStatus({
          orderId: order.id,
          type: "review_request",
          status: "failed",
          errorMessage: res.error || "send_failed",
        });
      }
    }

    return { processed: candidates.length, sent, skipped, errors };
  } catch (err) {
    console.error("[processAutomaticReviewRequests] Exception:", err);
    return { processed: 0, sent: 0, skipped: 0, errors: 0 };
  }
}

/**
 * 8. إرسال رسالة ترحيبية للعميل الجديد الذي أنشأ حساباً ولم يقم بأي طلب بعد
 */
export async function sendWelcomeRegistrationMessage(params: {
  customerPhone: string;
  discountCode?: string;
}): Promise<MoatmtResponse> {
  const code = (params.discountCode || "KSA10").trim();
  const lines = [
    "أهلاً فيك بين أهل الديوان 💛",
    "",
    "نوّرت ديوان البث للترفيه والاشتراكات الرقمية!",
    "ترحيبنا لك: خصم 10% على أول طلب 🎁",
    "",
    `اختر الاشتراك اللي تحبّه، واستخدم الكود *${code}* عند الدفع 🎟️`,
    "",
    "🛒 اطلب من هنا 👇",
    DEFAULT_STORE_URL,
    "",
    "نتمنّى لك أوقات حلوة مع ديوان البث 📺💛",
  ];

  return sendMoatmtMessage(params.customerPhone, lines.join("\n"));
}

export async function getWelcomeDelayMinutes(): Promise<number> {
  try {
    const { data } = await supabaseAdmin
      .from("store_settings")
      .select("value")
      .eq("key", "moatmt_welcome_delay_minutes")
      .maybeSingle();

    if (data?.value !== undefined && data?.value !== null && !isNaN(Number(data.value)) && Number(data.value) >= 0) {
      return Number(data.value);
    }
  } catch {}
  return 0; // إرسال فوري بمجرد التسجيل (والـ Cron يعمل كشبكة أمان احتياطية بدون تكرار)
}

/**
 * 8.5 إرسال رسالة الترحيب فوراً لحظة إنشاء الحساب (من صفحة /register)
 * — تتحقق أولاً من عدم وجود أي طلب سابق لهذا العميل (عبر user_id أو الجوال أو البريد)
 * — تحجز ذرياً في whatsapp_logs لضمان عدم التكرار أبداً حتى لو عمل الـ Cron لاحقاً
 */
export async function sendWelcomeRegistrationNow(params: {
  userId?: string;
  phone: string;
  email?: string;
  discountCode?: string;
}): Promise<{ ok: boolean; skipped?: boolean; reason?: string; error?: string }> {
  const cleanPhone = normalizePhoneNumber(params.phone || "");
  const phoneSuffix9 = getPhoneSuffix9(params.phone || "");
  if (!cleanPhone || phoneSuffix9.length < 8) {
    return { ok: false, skipped: true, reason: "invalid_phone" };
  }

  try {
    // 1. فحص سريع في whatsapp_logs لمنع التكرار
    const { data: existingLog } = await (supabaseAdmin as any)
      .from("whatsapp_logs")
      .select("id")
      .eq("store_id", STORE_ID)
      .is("order_id", null)
      .eq("type", "welcome_registration")
      .ilike("phone", `%${phoneSuffix9}`)
      .limit(1);

    if (Array.isArray(existingLog) && existingLog.length > 0) {
      return { ok: true, skipped: true, reason: "already_sent" };
    }

    // 2. التحقق من عدم وجود أي طلب سابق لهذا العميل
    let hasAnyOrder = false;

    if (params.userId) {
      const { data: byUser } = await supabaseAdmin
        .from("orders")
        .select("id")
        .eq("store_id", STORE_ID)
        .eq("user_id", params.userId)
        .limit(1);
      if (Array.isArray(byUser) && byUser.length > 0) hasAnyOrder = true;
    }

    if (!hasAnyOrder) {
      const { data: byPhone } = await supabaseAdmin
        .from("orders")
        .select("id")
        .eq("store_id", STORE_ID)
        .ilike("customer_phone", `%${phoneSuffix9}`)
        .limit(1);
      if (Array.isArray(byPhone) && byPhone.length > 0) hasAnyOrder = true;
    }

    if (!hasAnyOrder && params.email) {
      const { data: byEmail } = await supabaseAdmin
        .from("orders")
        .select("id")
        .eq("store_id", STORE_ID)
        .ilike("customer_email", params.email.trim())
        .limit(1);
      if (Array.isArray(byEmail) && byEmail.length > 0) hasAnyOrder = true;
    }

    // 3. حجز ذري في whatsapp_logs
    const claim = await claimPhoneWhatsappLog({
      phone: cleanPhone,
      type: "welcome_registration",
    });

    if (!claim.claimed) {
      return { ok: true, skipped: true, reason: "already_claimed" };
    }

    if (hasAnyOrder) {
      await updatePhoneWhatsappLogStatus({
        phone: cleanPhone,
        type: "welcome_registration",
        status: "skipped",
        errorMessage: "has_existing_order",
      });
      return { ok: true, skipped: true, reason: "has_existing_order" };
    }

    const res = await sendWelcomeRegistrationMessage({
      customerPhone: cleanPhone,
      discountCode: params.discountCode || "KSA10",
    });

    if (res.ok) {
      await updatePhoneWhatsappLogStatus({
        phone: cleanPhone,
        type: "welcome_registration",
        status: "sent",
        providerMsgId: res.id,
      });
      console.log(`[Moatmt Welcome Instant] ✅ Sent welcome message to ${cleanPhone}`);
      return { ok: true };
    }

    await updatePhoneWhatsappLogStatus({
      phone: cleanPhone,
      type: "welcome_registration",
      status: "failed",
      errorMessage: res.error || "send_failed",
    });
    return { ok: false, error: res.error || "send_failed" };
  } catch (err: any) {
    console.error("[sendWelcomeRegistrationNow] Exception:", err);
    return { ok: false, error: err?.message || "exception" };
  }
}

/**
 * 9. معالجة وإرسال الرسائل الترحيبية تلقائياً للعملاء المسجّلين حديثاً (بعد 20 دقيقة)
 * — تقتصر على الحسابات المنشأة خلال آخر 48 ساعة (لا تخاطب العملاء القدماء أبداً)
 * — تُستبعد أي حسابات لها أي طلب سابق (سواءً عبر user_id أو رقم الجوال أو البريد الإلكتروني)،
 *   وبذلك لا تصل أبداً لمن أنشأ حسابه تلقائياً أثناء عمل طلب.
 * — تُرسل مرة واحدة فقط لكل رقم جوال بفضل الفهرس الفريد في whatsapp_logs.
 */
export async function processWelcomeRegistrationMessages(options?: {
  delayMinutes?: number;
  maxHours?: number;
  limit?: number;
}): Promise<{ processed: number; sent: number; skipped: number; errors: number }> {
  const delayMin = options?.delayMinutes ?? (await getWelcomeDelayMinutes());
  const maxAgeHours = Math.min(options?.maxHours ?? 48, 48);
  const maxLimit = options?.limit ?? 15;

  const nowMs = Date.now();
  const minCreatedCutoff = new Date(nowMs - delayMin * 60 * 1000).toISOString();
  const maxCreatedCutoff = new Date(nowMs - maxAgeHours * 60 * 60 * 1000).toISOString();
  const ADMIN_ROLES = new Set(["admin", "super_admin", "staff", "manager"]);

  try {
    const { data: profiles, error } = await supabaseAdmin
      .from("profiles")
      .select("id, user_id, full_name, phone, email, role, created_at")
      .not("phone", "is", null)
      .lte("created_at", minCreatedCutoff)
      .gte("created_at", maxCreatedCutoff)
      .order("created_at", { ascending: false })
      .limit(maxLimit * 2);

    if (error || !profiles) {
      console.warn("[processWelcomeRegistrationMessages] Profiles query error:", error);
      return { processed: 0, sent: 0, skipped: 0, errors: 0 };
    }

    let sent = 0;
    let skipped = 0;
    let errors = 0;

    for (const profile of profiles) {
      if (sent >= maxLimit) break;

      if (profile.role && ADMIN_ROLES.has(String(profile.role).toLowerCase())) {
        skipped++;
        continue;
      }

      const cleanPhone = normalizePhoneNumber(profile.phone || "");
      const phoneSuffix9 = getPhoneSuffix9(profile.phone || "");
      if (!cleanPhone || phoneSuffix9.length < 8) {
        skipped++;
        continue;
      }

      // 1. فحص سريع في whatsapp_logs إن كانت الرسالة الترحيبية سُجِّلت مسبقاً لهذا الرقم
      const { data: existingLog } = await (supabaseAdmin as any)
        .from("whatsapp_logs")
        .select("id")
        .eq("store_id", STORE_ID)
        .is("order_id", null)
        .eq("type", "welcome_registration")
        .ilike("phone", `%${phoneSuffix9}`)
        .limit(1);

      if (Array.isArray(existingLog) && existingLog.length > 0) {
        skipped++;
        continue;
      }

      // 2. التأكد من عدم وجود أي طلب سابق لهذا العميل (عبر user_id أو رقم الجوال أو البريد)
      //    وهذا يستبعد تلقائياً كل من أُنشئ حسابه أثناء عمل طلب (أو سبق له الطلب كضيف)
      let hasAnyOrder = false;

      const profileUserId = profile.user_id || profile.id;
      if (profileUserId) {
        const { data: byUser } = await supabaseAdmin
          .from("orders")
          .select("id")
          .eq("store_id", STORE_ID)
          .eq("user_id", profileUserId)
          .limit(1);
        if (Array.isArray(byUser) && byUser.length > 0) hasAnyOrder = true;
      }

      if (!hasAnyOrder) {
        const { data: byPhone } = await supabaseAdmin
          .from("orders")
          .select("id")
          .eq("store_id", STORE_ID)
          .ilike("customer_phone", `%${phoneSuffix9}`)
          .limit(1);
        if (Array.isArray(byPhone) && byPhone.length > 0) hasAnyOrder = true;
      }

      if (!hasAnyOrder && profile.email) {
        const { data: byEmail } = await supabaseAdmin
          .from("orders")
          .select("id")
          .eq("store_id", STORE_ID)
          .ilike("customer_email", profile.email.trim())
          .limit(1);
        if (Array.isArray(byEmail) && byEmail.length > 0) hasAnyOrder = true;
      }

      // 3. حجز ذري في whatsapp_logs (UNIQUE (store_id, phone, type) WHERE order_id IS NULL)
      const claim = await claimPhoneWhatsappLog({
        phone: cleanPhone,
        type: "welcome_registration",
      });

      if (!claim.claimed) {
        skipped++;
        continue;
      }

      if (hasAnyOrder) {
        await updatePhoneWhatsappLogStatus({
          phone: cleanPhone,
          type: "welcome_registration",
          status: "skipped",
          errorMessage: "has_existing_order",
        });
        skipped++;
        console.log(`[Moatmt Welcome] 🛡️ Skipped ${cleanPhone} (customer already has an order)`);
        continue;
      }

      const res = await sendWelcomeRegistrationMessage({
        customerPhone: cleanPhone,
        discountCode: "KSA10",
      });

      if (res.ok) {
        sent++;
        await updatePhoneWhatsappLogStatus({
          phone: cleanPhone,
          type: "welcome_registration",
          status: "sent",
          providerMsgId: res.id,
        });
        console.log(`[Moatmt Welcome] ✅ Sent welcome message to ${cleanPhone}`);
      } else {
        errors++;
        await updatePhoneWhatsappLogStatus({
          phone: cleanPhone,
          type: "welcome_registration",
          status: "failed",
          errorMessage: res.error || "send_failed",
        });
      }
    }

    return { processed: profiles.length, sent, skipped, errors };
  } catch (err) {
    console.error("[processWelcomeRegistrationMessages] Exception:", err);
    return { processed: 0, sent: 0, skipped: 0, errors: 0 };
  }
}

