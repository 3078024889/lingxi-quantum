import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import PublicAnnouncementsPage from "@/components/PublicAnnouncementsPage";
export const metadata={title:{absolute:"公告与版本更新｜灵犀场 LINGXIFIELD"},description:"灵犀场网站升级、小程序版本更新、SIAI 资料与智能软件发布的最新核验公告。",alternates:{canonical:"/announcements"}};
export default function Page(){return <><Nav/><PublicAnnouncementsPage/><Footer/></>}
