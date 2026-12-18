import {buildSearchOptimizedToolMetadata} from "@/lib/seo/search-tool-metadata";
import ToolGuide from "@/components/seo/ToolGuide";
import PdfCompressionPage from "@/components/tools/PdfCompressionPage";

export default function Page(){
 return <PdfCompressionPage guide={<ToolGuide slug="pdf-compress"/>}/>;
}

export const metadata=buildSearchOptimizedToolMetadata("pdf-compress","zh");
