"use client";

import type {ReactNode} from "react";
import {usePathname} from "next/navigation";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import {toolTitle} from "@/lib/tools/card-i18n";
import {toolIntro} from "@/lib/tools/product-copy";
import {toolFacts} from "@/lib/seo/product-facts";
import {extraToolCopy} from "@/lib/tools/ui-copy-v86";
import ToolWorkspaceFrame from "./ToolWorkspaceFrame";

export default function ToolLocalizedHeading({
  title, intro, note, children, guide,
}: {
  title: ReactNode;
  intro: ReactNode;
  note?: ReactNode;
  children: ReactNode;
  guide?: ReactNode;
}) {
  const {lang} = useLingxiLang();
  const slug = usePathname().split("/").filter(Boolean).at(-1) ?? "";
  const name = lang === "zh" || typeof title !== "string" ? title : toolTitle(lang, slug, slug.replaceAll("-", " "));
  const description = lang === "zh" || typeof intro !== "string" ? intro : toolIntro(lang, slug) || toolFacts(slug, lang).summary;
  const hint = typeof note === "string" ? extraToolCopy(lang, note) || note : note;

  return <ToolWorkspaceFrame title={name} intro={description} note={hint} guide={guide}>{children}</ToolWorkspaceFrame>;
}
