import Link from "next/link";
import {DirectoryFrame} from "@/components/siai/DirectoryReference";

export async function generateMetadata({searchParams}:{searchParams:Promise<{q?:string}>}){
 return {title:"工具问题与解决方案｜灵犀场",description:"查找扫描件识别、照片处理、PDF 压缩和电子签名的操作步骤。",alternates:{canonical:"/solutions"},robots:{index:!(await searchParams).q,follow:true}};
}
const solutions=[
 {question:"扫描合同怎么变成可编辑文字？",terms:"扫描件 OCR 文字识别 scanned contract",steps:[
  ["用 PDF OCR 识别扫描页","/tools/pdf-ocr"],["检查识别文字后，再编辑或复制需要的内容","/tools/pdf-to-text"]]},
 {question:"报名照片太大怎么处理？",terms:"200KB 图片 压缩 裁剪 photo image",steps:[
  ["在图片工作区按报名要求裁剪","/tools/image-workspace"],["调整图片质量，导出后检查文件大小","/tools/batch-image"]]},
 {question:"合同如何在线签名？",terms:"电子签名 PDF contract sign",steps:[
  ["打开 PDF 并添加签名","/tools/e-sign-pdf"],["检查签名位置并下载副本","/tools/e-sign-pdf"]]},
 {question:"PDF 太大，发不了邮件？",terms:"压缩 附件 PDF too large email",steps:[
  ["选择压缩强度，然后检查结果","/tools/pdf-compress"],["仍超过附件限制时，按页拆分","/tools/pdf-merge-split"]]}
];
export default async function Page({searchParams}:{searchParams:Promise<{q?:string}>}){
 const raw=(await searchParams).q;
 const query=typeof raw==="string"?raw.trim().slice(0,120):"";
 const words=query.toLowerCase().split(/\s+/).filter(Boolean);
 const found=solutions.filter(item=>words.every(word=>(item.question+" "+item.terms).toLowerCase().includes(word)));
 return <DirectoryFrame title="今天想解决什么问题？">
  <form action="/solutions" className="flex flex-wrap gap-2"><input name="q" aria-label="搜索问题" defaultValue={query} className="min-h-11 min-w-0 flex-1 rounded-xl border bg-[var(--lx-panel)] p-3" placeholder="搜索 PDF、图片、OCR 或在线签名"/><button className="rounded-xl bg-indigo-600 px-5 text-white">搜索</button></form>
  {found.length===0?<p>没有匹配的问题。<Link className="underline" href="/solutions">查看全部问题</Link></p>:<div className="grid gap-4 md:grid-cols-2">
   {found.map(item=><article key={item.question} className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-5"><h2 className="text-xl font-bold">{item.question}</h2>
    <ol className="mt-3 list-decimal space-y-2 ps-5">{item.steps.map(([step,href])=><li key={step}><Link className="underline" href={href}>{step}</Link></li>)}</ol>
   </article>)}
  </div>}
 </DirectoryFrame>;
}
