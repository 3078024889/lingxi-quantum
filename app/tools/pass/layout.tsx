import type {Metadata} from "next";
import type {ReactNode} from "react";
import {absolutePrimary} from "@/lib/seo/site-domains";
import {SHARE_IMAGE_URL} from "@/lib/share-image";

const title = "灵犀场工具包会员 ToolPass｜PDF、图片与音视频工具";
const description = "经常处理文件？使用灵犀场工具包，合并 PDF、压缩图片、整理字幕。查看 7 天、30 天、90 天和 365 天方案及开通方式。";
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
