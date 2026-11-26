import { useEffect } from "react";
import { useRouterState } from "@tanstack/react-router";
import type { TrackingConfig } from "./types";
import { getGoogleAdsConfigScript } from "./google-ads";
import { getMetaPixelScript } from "./meta-pixel";
import { getSnapchatPixelScript } from "./snapchat-pixel";
import { getTikTokPixelScript } from "./tiktok-pixel";
import { trackPageView } from "./index";
import { useTrackingConfig } from "./useTrackingConfig";

function injectScriptOnce(id: string, options: { src?: string; code?: string }) {
  if (typeof document === "undefined") return;
  if (document.getElementById(id)) return;
  const s = document.createElement("script");
  s.id = id;
  if (options.src) {
    s.async = true;
    s.src = options.src;
  } else if (options.code) {
    s.textContent = options.code;
  }
  document.head.appendChild(s);
}

/**
 * مكون متكامل لإدارة وتحميل أكواد التتبع والبكسلات على المتصفح بأمان دون التسبب بأي تعارض ترطيب (Hydration)
 */
export function TrackingScripts({ initialConfig }: { initialConfig?: TrackingConfig | null }) {
  const { data: dynamicConfig } = useTrackingConfig();
  const config = dynamicConfig || initialConfig;

  const routerState = useRouterState();
  const pathname = routerState.location.pathname;

  // حقن بكسلات التتبع الإضافية مرة واحدة على المتصفح فقط (GA4 و Search Console محقونة أصلاً في <head>)
  useEffect(() => {
    if (!config) return;

    if (config.gtmId?.trim()) {
      const cleanId = config.gtmId.trim();
      injectScriptOnce(`gtm-script-${cleanId}`, {
        code: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${cleanId}');`,
      });
    }

    if (config.googleAdsId?.trim()) {
      const gadsScript = getGoogleAdsConfigScript(config.googleAdsId);
      if (gadsScript) {
        injectScriptOnce(`gads-config-${config.googleAdsId.trim()}`, { code: gadsScript });
      }
    }

    const metaScript = getMetaPixelScript(config.metaPixelId);
    if (metaScript) {
      injectScriptOnce(`meta-pixel-${config.metaPixelId?.trim()}`, { code: metaScript });
    }

    const snapScript = getSnapchatPixelScript(config.snapchatPixelId);
    if (snapScript) {
      injectScriptOnce(`snap-pixel-${config.snapchatPixelId?.trim()}`, { code: snapScript });
    }

    const tiktokScript = getTikTokPixelScript(config.tiktokPixelId);
    if (tiktokScript) {
      injectScriptOnce(`tiktok-pixel-${config.tiktokPixelId?.trim()}`, { code: tiktokScript });
    }
  }, [
    config?.gtmId,
    config?.googleAdsId,
    config?.metaPixelId,
    config?.snapchatPixelId,
    config?.tiktokPixelId,
  ]);

  // إرسال حدث PageView عند كل تنقل بين صفحات المتجر
  useEffect(() => {
    trackPageView(pathname);
  }, [pathname]);

  return null;
}
