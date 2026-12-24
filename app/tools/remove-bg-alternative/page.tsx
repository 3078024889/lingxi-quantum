import type { Metadata } from "next";
import { languageAlternates } from "@/lib/seo/global-seo";
import RemoveBgAlternative from "@/components/tools/RemoveBgAlternative";

export const metadata: Metadata = {
  title: "remove.bg 替代｜抠图不限次、本地不上传、批量20张｜灵犀场",
  description:
    "remove.bg 独立站已关闭。灵犀场抠图去背景：透明 PNG 高清导出、换背景、批量 20 张打包 ZIP，浏览器本地处理不上传，每日免费限额内可用，超出开通工具包，有效期内无限使用全场100+实用工具，超级划算。Remove.bg alternative with unlimited cutouts.",
  keywords: [
    "remove.bg alternative", "remove bg alternative", "removebg alternative",
    "抠图替代", "remove.bg替代", "抠图去背景", "在线抠图", "批量抠图",
    "background remover alternative", "transparent background",
  ],
  alternates: {
    canonical: "/tools/remove-bg-alternative",
    languages: languageAlternates("/tools/remove-bg-alternative"),
  },
  openGraph: {
    title: "抠图不用再按张付费了｜灵犀场",
    description: "100+ 工具 7 天 ¥29 不限次，抠图本地处理不上传，每日免费限额内可用，超出开通工具包，有效期内无限使用全场100+实用工具，超级划算。",
    type: "website",
  },
};

const FAQ_JSONLD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "remove.bg 关闭后，图片抠图去哪？",
      acceptedAnswer: {
        "@type": "Answer",
        text: "灵犀场抠图去背景：人像、商品、宠物一键抠出，透明 PNG 高清导出，可换纯色、渐变或背景图，批量 20 张打包 ZIP，浏览器本地处理不上传，每日免费限额内可用，超出开通工具包，有效期内无限使用全场100+实用工具，超级划算。",
      },
    },
    {
      "@type": "Question",
      name: "What is a good remove.bg alternative?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "LINGXIFIELD Background Remover: one-click cutouts for portraits, products and pets, transparent PNG export, background swap, batch of 20 with ZIP, processed locally in your browser with no upload. Free within the daily limit. Beyond that, get a ToolPass for unlimited use of 100+ tools during its validity — great value.",
      },
    },
    {
      "@type": "Question",
      name: "抠图图片会上传吗？",
      acceptedAnswer: {
        "@type": "Answer",
        text: "不会。灵犀场抠图在浏览器本地运行，图片不离开你的设备。",
      },
    },
  ],
};

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_JSONLD) }}
      />
      <RemoveBgAlternative />
    </>
  );
}
