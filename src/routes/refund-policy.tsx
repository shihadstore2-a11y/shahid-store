import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  AppWindow,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  Headphones,
  MessageCircle,
  RotateCcw,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { SiteLayout } from "@/components/SiteLayout";

export const Route = createFileRoute("/refund-policy")({
  head: () => ({
    meta: [
      { title: "سياسة الإلغاء والاسترجاع — ديوان البث" },
      {
        name: "description",
        content:
          "سياسة الإلغاء والاسترجاع الرسمية لمتجر ديوان البث للاشتراكات الرقمية، الضوابط والشروط الاستثنائية وإجراءات التحقق الفني.",
      },
      { property: "og:title", content: "سياسة الإلغاء والاسترجاع — ديوان البث" },
      {
        property: "og:description",
        content:
          "اطّلع على سياسة عدم الاسترجاع للمنتجات الرقمية والشروط الاستثنائية المحددة وآلية التحقق والمراجعة.",
      },
      { property: "og:url", content: "https://ksa-tv.com/refund-policy" },
    ],
    links: [
      { rel: "canonical", href: "https://ksa-tv.com/refund-policy" },
    ],
  }),
  component: RefundPolicyPage,
});

function RefundPolicyPage() {
  return (
    <SiteLayout>
      <section className="border-b border-border bg-gradient-to-b from-secondary/60 to-background">
        <div className="mx-auto max-w-4xl px-4 py-10 text-center sm:py-16">
          <span className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent/15 px-3 py-1 text-xs font-black text-accent">
            <RotateCcw className="h-3 w-3" /> سياسة الإلغاء والاسترجاع
          </span>
          <h1 className="mt-4 text-3xl font-black sm:text-4xl">
            سياسة الإلغاء والاسترجاع للمنتجات الرقمية
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            تخضع جميع المشتريات في متجر <strong>ديوان البث</strong> لطبيعة
            الخدمات والمنتجات الرقمية الفورية التي تُستهلك ويبدأ تنفيذها بمجرد
            إصدار بيانات الدخول، وذلك وفقاً لاستثناءات المنتجات الرقمية في نظام
            التجارة الإلكترونية. وعليه فإن جميع المبيعات تُعدّ{" "}
            <strong>نهائية وغير قابلة للإلغاء أو الاستبدال أو الاسترجاع</strong>{" "}
            بمجرد إنشاء أو إرسال بيانات الاشتراك، إلا في أضيق الحالات الاستثنائية
            المشروطة أدناه.
          </p>
          <p className="mt-2 text-xs text-muted-foreground">آخر تحديث: 2026/11/26</p>
        </div>
      </section>

      <section className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:py-14">
        {/* القاعدة الأساسية */}
        <div className="rounded-3xl border border-amber-500/35 bg-card p-6 shadow-[var(--shadow-card)] sm:p-8">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
              <ShieldAlert />
            </div>
            <h2 className="text-xl font-black sm:text-2xl">
              أولاً: طبيعة الاشتراكات الرقمية (البيع النهائي)
            </h2>
          </div>
          <p className="leading-relaxed text-muted-foreground">
            بمجرد تأكيد الدفع وإصدار بيانات الاشتراك الرقمي (اسم المستخدم، كلمة
            المرور، ورابط أو كود التفعيل) من السيرفر المزوّد، يتم احتساب تكلفة
            الاشتراك فوراً على المنصة ولا يمكن إلغاؤه أو إعادة بيعه لطرف آخر.
            لذلك يقرّ العميل عند إتمام الدفع بأن الخدمة الرقمية غير مشمولة بحق
            الإلغاء أو الاسترجاع المعتاد للمنتجات المادية.
          </p>
        </div>

        {/* الحالات الاستثنائية الصارمة */}
        <div className="rounded-3xl border border-border bg-card p-6 shadow-[var(--shadow-card)] sm:p-8">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-success/15 text-success">
              <ClipboardCheck />
            </div>
            <h2 className="text-xl font-black sm:text-2xl">
              ثانياً: الشروط الاستثنائية المقيّدة لقبول طلب المراجعة المالية
            </h2>
          </div>
          <p className="leading-relaxed text-muted-foreground">
            لا يُقبل أي طلب استرجاع إلا في حال <strong>تحقق جميع الشروط الستة التالية مجتمعةً</strong> دون الإخلال بأي شرط منها، ويسقط الحق في المراجعة فور تخلّف أي بند واحد:
          </p>
          <ul className="mt-4 space-y-3">
            <Bullet>
              <strong>تعذّر التسليم الكلي فقط:</strong> ثبوت عدم قدرة المتجر على
              إصدار أو تفعيل الاشتراك نهائياً بعد مرور <strong>72 ساعة عمل</strong>{" "}
              كاملة من تأكيد السداد البنكي الفعلي، مع تعذّر توفير باقة أو سيرفر
              بديل مكافئ.
            </Bullet>
            <Bullet>
              <strong>صفر استخدام فعلي على السيرفر:</strong> إثبات عدم تسجيل
              الدخول بالحساب أو استخدام بيانات الاشتراك ولو لمرة واحدة أو على أي
              جهاز، ويُعتمد حصراً في ذلك على <strong>سجلات الاتصال التقنية (Server Connection Logs)</strong>{" "}
              الخاصة بالمزوّد.
            </Bullet>
            <Bullet>
              <strong>المهلة الزمنية الحصرية:</strong> تقديم طلب رسمي مكتوب عبر
              البريد الإلكتروني الرسمي للمتجر (<span dir="ltr">info@ksa-tv.com</span>) أو
              تذكرة الدعم خلال مدة لا تتجاوز <strong>24 ساعة فقط</strong> من لحظة
              إتمام الدفع.
            </Bullet>
            <Bullet>
              <strong>استنفاد الحلول التقنية والاستبدال أولاً:</strong> التعاون
              الكامل مع فريق الدعم الفني لتطبيق كافة خطوات الفحص والإعداد، وقبول
              خيار <strong>الإصلاح أو الاستبدال بسيرفر بديل</strong> كأولوية
              إلزامية قبل النظر في أي تسوية مالية.
            </Bullet>
            <Bullet>
              <strong>تقديم الإثباتات التقنية والمالية الكاملة:</strong> إرفاق رقم
              الطلب، إيصال الدفع البنكي الرسمي، لقطات شاشة وفيديو واضح لرسالة
              الخطأ مع إظهار نوع الجهاز وإصدار التطبيق، وتجربة الاشتراك على{" "}
              <strong>جهازين مختلفين وشبكتي إنترنت مختلفتين</strong> لإثبات عدم
              ارتباط الخلل بجهاز العميل أو مزوّد الإنترنت (ISP).
            </Bullet>
            <Bullet>
              <strong>سلامة البيانات والتوافق المسبق:</strong> أن يكون العميل قد
              أدخل بيانات التواصل (الجوال والبريد الإلكتروني) بصورة صحيحة تماماً،
              وتحقق مسبقاً من توافق جهازه وسرعة اتصاله قبل الشراء.
            </Bullet>
          </ul>
        </div>

        {/* الحالات المستثناة نهائياً */}
        <div className="rounded-3xl border border-border bg-card p-6 shadow-[var(--shadow-card)] sm:p-8">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-destructive/15 text-destructive">
              <XCircle />
            </div>
            <h2 className="text-xl font-black sm:text-2xl">
              ثالثاً: الحالات غير المشمولة بالاسترجاع نهائياً
            </h2>
          </div>
          <p className="leading-relaxed text-muted-foreground">
            يُرفض طلب الاسترجاع تلقائياً وبشكل نهائي في أي من الحالات الآتية:
          </p>
          <ul className="mt-4 space-y-2.5">
            <RejectBullet>
              إرسال بيانات الاشتراك للعميل أو ظهور أي عملية تسجيل دخول أو تشغيل
              في سجلات السيرفر ولو لدقيقة واحدة.
            </RejectBullet>
            <RejectBullet>
              تغيير الرأي أو التراجع عن قرار الشراء أو عدم الرغبة في الاستمرار
              بعد إتمام الطلب.
            </RejectBullet>
            <RejectBullet>
              ضعف سرعة الإنترنت لدى العميل، أو عدم استقرار الشبكة، أو قيود/حجب
              مزوّد خدمة الإنترنت (ISP) في بلد أو منطقة العميل.
            </RejectBullet>
            <RejectBullet>
              عدم معرفة العميل بطريقة التثبيت أو التشغيل، أو امتناعه عن اتباع
              تعليمات فريق الدعم الفني أو <Link to="/activation-guide" className="font-bold text-accent hover:underline">دليل التفعيل</Link>.
            </RejectBullet>
            <RejectBullet>
              مشاكل الجهاز الخاص بالعميل، أو عدم توافق الشاشة/الهاتف، أو توقف أو
              انتهاء الفترة المجانية لتطبيق المشغّل الخارجي المثبت على الجهاز.
            </RejectBullet>
            <RejectBullet>
              إدخال بريد إلكتروني أو رقم جوال غير صحيح أثناء إتمام الطلب، أو
              مشاركة بيانات الحساب على أكثر من جهاز متزامن مما يؤدي لحظره.
            </RejectBullet>
            <RejectBullet>
              تحديثات السيرفر الدورية أو تغيير ترتيب القنوات أو حذف/تحديث بعض
              عناوين المكتبة من قِبل الجهة المزوّدة للخدمة.
            </RejectBullet>
            <RejectBullet>
              الطلبات التي مرّ عليها أكثر من 24 ساعة من وقت السداد أو التي تمت
              خلال العروض الموسمية والباقات المخفضة والمجمّعة.
            </RejectBullet>
          </ul>
          <div className="mt-5 rounded-2xl border border-border bg-muted/30 p-4">
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <Headphones className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <span>
                لضمان راحتك، يوفّر المتجر{" "}
                <strong className="text-card-foreground">دليل تفعيل مصوّراً</strong> و
                <strong className="text-card-foreground"> دعماً فنياً متواصلاً</strong>{" "}
                للمساعدة في الإعداد وحل أي إشكال تقني أو توفير بديل ضمن الضمان
                التشغيلي.
              </span>
            </p>
          </div>
        </div>

        {/* الرسوم الإدارية ومدة المعالجة */}
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-3xl border border-border bg-card p-6 shadow-[var(--shadow-card)] sm:p-7">
            <div className="mb-3 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/15 text-accent">
                <Clock />
              </div>
              <h2 className="text-lg font-black sm:text-xl">
                رابعاً: آلية المراجعة والمدة الزمنية
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              في الحالة النادرة التي تستوفي جميع الشروط الاستثنائية المذكورة
              أعلاه وتوافق عليها الإدارة التقنية والمالية كتابياً:
            </p>
            <ul className="mt-3 space-y-2">
              <Bullet>
                تخضع المراجعة التقنية للتحقق من السجلات لمدة تتراوح بين 3 إلى 5
                أيام عمل.
              </Bullet>
              <Bullet>
                تُخصم رسوم بوابة الدفع الإلكتروني والعمولات البنكية ورسوم المعالجة
                غير القابلة للاسترداد.
              </Bullet>
              <Bullet>
                يتم إرجاع صافي المبلغ حصراً إلى نفس البطاقة أو وسيلة الدفع الأصلية
                خلال <strong>14 إلى 21 يوم عمل</strong> حسب سياسة البنك المصدر.
              </Bullet>
            </ul>
          </div>

          <div className="rounded-3xl border border-border bg-card p-6 shadow-[var(--shadow-card)] sm:p-7">
            <div className="mb-3 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/15 text-accent">
                <AppWindow />
              </div>
              <h2 className="text-lg font-black sm:text-xl">
                خامساً: تطبيقات التشغيل والضمان
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              رسوم الاشتراك تغطّي خدمة البث والسيرفر الرقمي فقط، ولا تشمل أي
              تطبيقات مشغّل خارجية مدفوعة (مثل تطبيقات الشاشات الذكية) يختار
              العميل استخدامها على جهازه.
            </p>
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-border bg-muted/25 p-3 text-xs text-muted-foreground">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>
                عند حدوث عطل كلي مستمر في السيرفر خلال فترة الصلاحية، يُفعَّل{" "}
                <strong className="text-foreground">الضمان التشغيلي بالاستبدال</strong>{" "}
                لتعويض المدة المتبقية دون استرداد نقدي.
              </span>
            </div>
          </div>
        </div>

        {/* إقرار وروابط ذات صلة */}
        <div
          className="rounded-3xl border border-accent/40 bg-card p-6 text-center shadow-[var(--shadow-card)] sm:p-8"
          style={{
            backgroundImage:
              "radial-gradient(circle at 50% 0%, color-mix(in oklab, var(--accent) 12%, transparent), transparent 65%)",
          }}
        >
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-accent/15 text-accent">
            <FileCheck2 className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-black sm:text-xl">
            تواصل مع فريق الدعم الفني
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            إتمام عملية الشراء في متجر ديوان البث يُعدّ إقراراً وموافقة كاملة
            وملزمة على جميع بنود سياسة الاسترجاع هذه و{" "}
            <Link to="/terms" className="font-bold text-accent hover:underline">
              الشروط والأحكام
            </Link>{" "}
            و{" "}
            <Link to="/privacy" className="font-bold text-accent hover:underline">
              سياسة الخصوصية
            </Link>
            .
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-black text-accent-foreground shadow-md transition hover:opacity-90"
            >
              <MessageCircle className="h-4 w-4" /> تواصل مع الدعم
            </Link>
            <a
              href="mailto:info@ksa-tv.com"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-background/60 px-5 py-2.5 text-sm font-bold text-foreground transition hover:border-accent hover:text-accent"
              dir="ltr"
            >
              info@ksa-tv.com
            </a>
          </div>
        </div>

        <div className="border-t border-border pt-6 text-center text-xs text-muted-foreground">
          © جميع الحقوق محفوظة {new Date().getFullYear()} — مؤسسة ديوان البث — المملكة العربية السعودية
        </div>
      </section>
    </SiteLayout>
  );
}

function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2.5 text-sm leading-relaxed text-card-foreground">
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
      <span>{children}</span>
    </li>
  );
}

function RejectBullet({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2.5 text-sm leading-relaxed text-card-foreground">
      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
      <span>{children}</span>
    </li>
  );
}
