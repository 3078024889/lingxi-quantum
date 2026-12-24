import type {Metadata} from "next";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import VideoToolkitWorkbench from "@/components/tools/VideoToolkitWorkbench";
import {languageAlternates} from "@/lib/seo/global-seo";

export const metadata:Metadata={
 title:"视频定格 / Stop Motion｜灵犀场",
 description:"选乐高动画、手绘逐帧、云朵延时等预设，按间隔抽帧组成定格视频，可加往返效果，本地处理不上传。",
 alternates:{canonical:"/tools/stop-motion-video",languages:languageAlternates("/tools/stop-motion-video")}
};

export default function Page(){
 return <AdvancedToolPage title="视频定格 / Stop Motion" intro="选乐高动画、手绘逐帧、云朵延时等预设，按间隔抽帧组成定格视频，可加往返效果，本地处理不上传。"><VideoToolkitWorkbench initialMode="stop-motion" standalone/></AdvancedToolPage>
}
