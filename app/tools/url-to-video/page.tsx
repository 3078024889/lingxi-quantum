import type {Metadata} from "next";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import UrlToVideoWorkbench from "@/components/tools/UrlToVideoWorkbench";
import ToolGuide from "@/components/seo/ToolGuide";
import {languageAlternates} from "@/lib/seo/global-seo";

export const metadata:Metadata={
 title:"网页链接转竖屏视频｜灵犀场",
 description:"把你自己或已获授权的公开网页标题、简介与封面，本地生成 720×1280 竖屏推广视频。不下载搬运他人视频，不绕过登录与付费墙。",
 alternates:{canonical:"/tools/url-to-video",languages:languageAlternates("/tools/url-to-video")}
};

export default function Page(){
 return <><AdvancedToolPage title="网页链接转竖屏视频" intro="粘贴你自己的网页链接，生成适合抖音、小红书、视频号的竖屏推广视频；也可以手动填写标题。"><UrlToVideoWorkbench/></AdvancedToolPage><ToolGuide slug="url-to-video"/></>;
}
