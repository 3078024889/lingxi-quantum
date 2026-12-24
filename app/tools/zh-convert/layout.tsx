import ToolGuide from "@/components/seo/ToolGuide";
import type { ReactNode } from "react";
import { buildToolMetadata } from "@/lib/tools/seo";
export const metadata = buildToolMetadata("zh-convert");
export default function ToolLayout({ children }: { children: ReactNode }) {
  return (<>{children}<ToolGuide slug="zh-convert" /></>);
}
