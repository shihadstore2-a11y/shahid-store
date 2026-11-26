import { createFileRoute, Link } from "@tanstack/react-router";
import {
  CheckCircle2,
  Cookie,
  CreditCard,
  Lock,
  Mail,
  ShieldCheck,
  UserCheck,
  UserCog,
} from "lucide-react";
import { SiteLayout } from "@/components/SiteLayout";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "سياسة الخصوصية — ديوان البث" },
      {
        name: "description",
        content:
          "سياسة الخصوصية لمتجر ديوان البث: كيفية جمع وحماية البيانات الشخصية، أمان المدفوعات الإلكترونية، ملفات تعريف الارتباط، وحقوق العميل.",
      },
      { property: "og:title", content: "سياسة الخصوصية — ديوان البث" },
      {
        property: "og:description",
        content:
          "نلتزم بسرية بيانات عملائنا وحمايتها وفق أعلى معايير الأمان ونظام حماية البيانات الشخصية.",
      },
      { property: "og:url", content: "https://ksa-tv.com/privacy" },
    ],
    links: [
      { rel: "canonical", href: "https://ksa-tv.com/privacy" },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <SiteLayout>
      <section className="border-b border-border bg-gradient-to-b from-secondary/60 to-background">
        <div className="mx-auto max-w-4xl px-4 py-10 text-center sm:py-16">
          <span className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent/15 px-3 py-1 text-xs font-black text-accent">
            <ShieldCheck className="h-3 w-3" /> سياسة الخصوصية
          </span>
          <h1 className="mt-4 text-3xl font-black sm:text-4xl">
            سياسة الخصوصية وحماية البيانات
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            تلتزم مؤسسة <strong>ديوان البث</strong> (<span dir="ltr">ksa-tv.com</span>)
            بحماية خصوصية زوارها وعملائها في المملكة العربية السعودية وخارجها،
            والامتثال لأنظمة حماية البيانات الشخصية المعتمدة. توضّح هذه السياسة
            بشفافية نوع البيانات التي نجمعها وكيفية استخدامها وحمايتها.
          </p>
          <p className="mt-2 text-xs text-muted-foreground">آخر تحديث: 2026/11/26</p>
        </div>
      </section>

      <section className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:py-14">
        <Block icon={<UserCog />} title="1. البيانات التي نجمعها وكيفية استخدامها">
          <p className="leading-relaxed text-muted-foreground">
            نجمع فقط الحد الأدنى من البيانات اللازمة لتنفيذ طلبك وتقديم الدعم
            الفني بكفاءة:
          </p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-3">
            <Bullet>الاسم الكامل</Bullet>
            <Bullet>البريد الإلكتروني</Bullet>
            <Bullet>رقم الجوال (للتفعيل والدعم)</Bullet>
          </ul>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            تُستخدم هذه البيانات حصراً للأغراض التالية:
          </p>
          <ul className="mt-3 space-y-2">
            <Bullet>معالجة الطلبات وإصدار وتفعيل الاشتراكات الرقمية وإرسال تفاصيلها.</Bullet>
            <Bullet>تقديم الدعم الفني وخدمة ما بعد البيع والرد على استفسارات العملاء.</Bullet>
            <Bullet>إرسال إشعارات حالة الطلب والتحديثات التشغيلية الهامة.</Bullet>
            <Bullet>الوقاية من الاحتيال الإلكتروني والتحقق من سلامة المعاملات.</Bullet>
          </ul>
        </Block>

        <Block icon={<CreditCard />} title="2. أمان المدفوعات والبطاقات البنكية">
          <p className="leading-relaxed text-muted-foreground">
            تتم جميع عمليات الدفع الإلكتروني (مدى، فيزا، ماستركارد، Apple Pay) عبر
            بوابات دفع إلكترونية معتمدة ومرخصة ومشفرة بالكامل وفق معيار الأمان
            العالمي (<strong>PCI-DSS</strong>). <strong>لا يقوم متجر ديوان البث بتخزين أو الاطلاع على أرقام البطاقات البنكية أو رموز الأمان (CVV)</strong>{" "}
            على خوادمه في أي وقت.
          </p>
        </Block>

        <Block icon={<Cookie />} title="3. ملفات تعريف الارتباط وتقنيات التحليل (Cookies)">
          <p className="leading-relaxed text-muted-foreground">
            يستخدم الموقع ملفات تعريف الارتباط (Cookies) وأدوات التحليل والقياس
            الإحصائي (مثل Google Analytics ووسوم الإعلانات المعتمدة) بهدف تحسين
            أداء المتجر، حفظ جلسة المستخدم، وقياس كفاءة الحملات الإعلانية دون
            انتهاك خصوصيتك. يمكنك التحكم في ملفات تعريف الارتباط أو تعطيلها في أي
            وقت من خلال إعدادات متصفحك.
          </p>
        </Block>

        <Block icon={<Lock />} title="4. سرية المعلومات وعدم مشاركتها">
          <p className="leading-relaxed text-muted-foreground">
            نلتزم التزاماً صارماً بعدم بيع أو تأجير أو المتاجرة ببيانات العملاء
            لأي طرف ثالث. ولا تُشارك البيانات إلا في أضيق نطاق تشغيلي ضروري مع
            الشركاء التقنيين المعتمدين لإتمام الدفع أو إرسال إشعارات الطلب، أو
            عند وجود التزام نظامي رسمي.
          </p>
        </Block>

        <Block icon={<UserCheck />} title="5. حقوق العميل وحماية البيانات">
          <p className="leading-relaxed text-muted-foreground">
            تُحفظ جميع البيانات عبر اتصالات مشفّرة (HTTPS/TLS) وخوادم محمية،
            ويحق للعميل في أي وقت طلب الاطلاع على بياناته المسجلة، تصحيحها، أو
            طلب حذف حسابه وبياناته عبر التواصل معنا رسمياً.
          </p>
        </Block>

        <div
          className="rounded-3xl border border-accent/40 bg-card p-6 text-center shadow-[var(--shadow-card)] sm:p-8"
          style={{
            backgroundImage:
              "radial-gradient(circle at 50% 0%, color-mix(in oklab, var(--accent) 12%, transparent), transparent 65%)",
          }}
        >
          <h2 className="text-lg font-black sm:text-xl">التواصل بخصوص الخصوصية</h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            لأي استفسار يتعلق بسياسة الخصوصية أو لطلب تعديل أو حذف بياناتك،
            يرجى التواصل معنا عبر البريد الرسمي أو{" "}
            <Link to="/contact" className="font-bold text-accent hover:underline">
              صفحة التواصل
            </Link>
            ، كما يمكنك مراجعة{" "}
            <Link to="/terms" className="font-bold text-accent hover:underline">
              الشروط والأحكام
            </Link>{" "}
            و{" "}
            <Link to="/refund-policy" className="font-bold text-accent hover:underline">
              سياسة الاسترجاع
            </Link>
            .
          </p>
          <div className="mt-4 flex justify-center">
            <a
              href="mailto:info@ksa-tv.com"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-background/60 px-5 py-2.5 text-sm font-bold text-foreground transition hover:border-accent hover:text-accent"
              dir="ltr"
            >
              <Mail className="h-4 w-4 text-accent" /> info@ksa-tv.com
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

function Block({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-3xl border border-border bg-card p-6 shadow-[var(--shadow-card)] sm:p-8">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/15 text-accent">
          {icon}
        </div>
        <h2 className="text-xl font-black sm:text-2xl">{title}</h2>
      </div>
      {children}
    </div>
  );
}

function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2 text-sm text-card-foreground">
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
      <span>{children}</span>
    </li>
  );
}
