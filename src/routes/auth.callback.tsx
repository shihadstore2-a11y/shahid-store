import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth/callback")({
  validateSearch: (s: Record<string, unknown>) => ({
    return_to: typeof s.return_to === "string" ? s.return_to : "",
    redirect_to: typeof s.redirect_to === "string" ? s.redirect_to : "",
  }),
  head: () => ({
    meta: [
      { title: "جاري التحقق والمتابعة... — ديوان البث" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthCallbackPage,
});

function AuthCallbackPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [statusMessage, setStatusMessage] = useState("جاري التحقق من أمان الرابط والتوجيه لمتجرك...");

  useEffect(() => {
    const rawTarget = search.return_to || search.redirect_to || "";
    const hash = window.location.hash || "";
    const currentParams = new URLSearchParams(window.location.search);
    const code = currentParams.get("code");
    const tokenHash = currentParams.get("token_hash");
    const type = currentParams.get("type");
    const isRecovery =
      type === "recovery" ||
      hash.includes("type=recovery") ||
      rawTarget.includes("/reset-password");

    // 1. إذا كان الهدف متجراً فرعياً أو رابط reset-password، ننقل كافة معلمات الجلسة (code / token_hash / hash)
    if (rawTarget) {
      try {
        const parsedTarget = new URL(rawTarget);
        if (code && !parsedTarget.searchParams.has("code")) {
          parsedTarget.searchParams.set("code", code);
        }
        if (tokenHash && !parsedTarget.searchParams.has("token_hash")) {
          parsedTarget.searchParams.set("token_hash", tokenHash);
        }
        if (type && !parsedTarget.searchParams.has("type")) {
          parsedTarget.searchParams.set("type", type);
        }
        const finalUrl = `${parsedTarget.origin}${parsedTarget.pathname}${parsedTarget.search}${hash}`;
        setStatusMessage("جاري توجيهك الآن...");
        window.location.replace(finalUrl);
        return;
      } catch (e) {
        console.warn("[AuthCallback] Invalid return_to URL:", rawTarget, e);
      }
    }

    // 2. إذا كان الطلب على المنصة الرئيسية نفسها
    (async () => {
      try {
        if (tokenHash && isRecovery) {
          window.location.replace(`/reset-password?token_hash=${encodeURIComponent(tokenHash)}&type=recovery`);
          return;
        }
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (!error) {
            navigate({ to: isRecovery ? "/reset-password" : "/account", replace: true });
            return;
          }
        }
        const { data } = await supabase.auth.getSession();
        if (data.session) {
          navigate({ to: isRecovery ? "/reset-password" : "/account", replace: true });
          return;
        }
      } catch (err) {
        console.error("[AuthCallback] session error:", err);
      }

      if (isRecovery) {
        window.location.replace(`/reset-password${window.location.search}${hash}`);
      } else {
        navigate({ to: "/account", replace: true });
      }
    })();
  }, [search.return_to, search.redirect_to, navigate]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent mb-4" />
      <h2 className="text-lg font-black">{statusMessage}</h2>
      <p className="mt-2 text-xs text-muted-foreground">لن يستغرق الأمر سوى لحظات قليلة...</p>
    </div>
  );
}
