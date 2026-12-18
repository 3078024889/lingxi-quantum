"use client";

import type {ReactNode} from "react";
import FaqSection, {type BilingualFaqItem} from "@/components/FaqSection";
import type {ToolMeta} from "@/lib/tools/types";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import {toolTitle} from "@/lib/tools/card-i18n";
import {toolCardLine} from "@/lib/tools/hub-copy-v1470";
import RelatedTools from "./RelatedTools";
import ToolWorkspaceFrame from "./ToolWorkspaceFrame";

export default function ToolShell({tool, children, faq, guide}: {
  tool: ToolMeta;
  children: ReactNode;
  faq?: BilingualFaqItem[];
  guide?: ReactNode;
  techNoteZh?: string;
  techNoteEn?: string;
}) {
  const {lang} = useLingxiLang();
  const title = toolTitle(lang, tool.slug, lang === "zh" ? tool.titleZh : tool.titleEn);
  const kind = tool.category === "pdf" ? "document" : tool.category === "image" ? "image" : tool.category === "qr" ? "qr" : "utility";
  const summary = toolCardLine(lang, tool.slug, kind, tool.oneLinerZh, tool.oneLinerEn);

  return (
    <ToolWorkspaceFrame title={title} intro={summary} guide={
      <>
        {guide}
        {faq && faq.length > 0 && <FaqSection items={faq} />}
        <RelatedTools slugs={tool.related} />
      </>
    }>
      {children}
    </ToolWorkspaceFrame>
  );
}
