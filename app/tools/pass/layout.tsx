import type {Metadata} from "next";
import type {ReactNode} from "react";
import {absolutePrimary} from "@/lib/seo/site-domains";
import {SHARE_IMAGE_URL} from "@/lib/share-image";

const title = "灵犀场 ToolPass｜100+ 实用工具、全球价格对比与费用计算器";
const description = "查看灵犀场 ToolPass 的四档套餐，试用 PDF、图片、视频、字幕和 OCR 工具。按官方来源比较全球工具的功能、计费周期与实际使用费用。";
const url = absolutePrimary("/tools/pass");

export const metadata: Metadata = {
  title: {absolute: title},
  description,
  alternates: {canonical: url},
  openGraph: {
    type: "website",
    url,
    siteName: "灵犀场 LINGXIFIELD",
    title,
    description,
    images: [{url: SHARE_IMAGE_URL, width: 1200, height: 630, alt: "灵犀场 LINGXIFIELD"}],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [SHARE_IMAGE_URL],
  },
};

export default function ToolPassLayout({children}: {children: ReactNode}) {
  return children;
}
