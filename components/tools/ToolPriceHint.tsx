"use client";

// Per-use pricing retired 2026-12-24. This hint no longer fetches a
// per-unit price; it states the free allowance and the all-tools pass.
import Link from "next/link";
import {useMemo} from "react";
import {usePathname} from "next/navigation";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";

const PASS_TOOLS=new Set([
  "audio-transcription","batch-image-watermark-remover","burn-after-read-file",
  "e-sign-pdf","food-calorie","id-photo-ai","image-watermark-remover","pdf-editor",
  "subtitle-translate","temp-mail-batch","video-dubbing","video-transcription",
  "video-watermark-remover","privacy-cleaner","temp-mail",
]);

const COPY:Record<LingxiLang,string>={
  zh:"每天免费 1 次 · 开通全场工具包 100+ 工具随便用（7 天 29 元 / 30 天 99 元）",
  en:"1 free use daily · All-tools pass covers 100+ tools ($29 / 7 days, $99 / 30 days)",
  ja:"毎日1回無料 · 共通パスで100以上のツールが使い放題（7日$29／30日$99）",
  ko:"매일 1회 무료 · 전체 도구 이용권으로 100개 이상 도구 무제한 (7일 $29 / 30일 $99)",
  fr:"1 usage gratuit par jour · Pass tout-en-un : 100+ outils (29 $ / 7 jours, 99 $ / 30 jours)",
  de:"1× täglich gratis · All-Tools-Pass: 100+ Werkzeuge (29 $ / 7 Tage, 99 $ / 30 Tage)",
  es:"1 uso gratis al día · Pase completo: más de 100 herramientas (29 $ / 7 días, 99 $ / 30 días)",
  pt:"1 uso grátis por dia · Passe completo: mais de 100 ferramentas (US$ 29 / 7 dias, US$ 99 / 30 dias)",
  ar:"استخدام مجاني مرة يوميًا · باقة الأدوات تشمل أكثر من 100 أداة (29 دولارًا / 7 أيام، 99 دولارًا / 30 يومًا)",
};

export default function ToolPriceHint(){
  const pathname=usePathname()||"";
  const slug=useMemo(()=>{
    const m=pathname.match(/^\/tools\/([^/?#]+)/);
    return m?.[1]||"";
  },[pathname]);
  const{lang}=useLingxiLang();
  if(!PASS_TOOLS.has(slug))return null;
  return <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
    <Link href="/tools/pass" className="rounded-full border border-[var(--lx-line)] bg-[var(--lx-soft)] px-3 py-1.5 text-[var(--lx-ink)] underline-offset-4 hover:underline">
      {COPY[lang]||COPY.en}
    </Link>
  </div>;
}
