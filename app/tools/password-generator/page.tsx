import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import PasswordGeneratorWorkbench from "@/components/tools/PasswordGeneratorWorkbench";
import {buildSearchOptimizedToolMetadata} from "@/lib/seo/search-tool-metadata";
export const metadata=buildSearchOptimizedToolMetadata("password-generator","zh");
export default function Page(){return <AdvancedToolPage title="密码生成器" intro="免费不限次：在浏览器本地生成强随机密码，可选长度与字符集、批量生成、易记口令短语，带强度评估。不上传、不保存。"><PasswordGeneratorWorkbench/></AdvancedToolPage>;}
