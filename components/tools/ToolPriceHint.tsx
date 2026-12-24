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
  zh:"每日免费限额内可用 · 开通全场工具包 100+ 工具随便用（7 天 29 元 / 30 天 99 元）",
  en:"Free within the daily limit. Beyond that, get a ToolPass for unlimited use of 100+ tools during its validity — great value.match(/^\/tools\/([^/?#]+)/);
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
