export type PdfTextStyle={fontFamily?:string;bold?:boolean;italic?:boolean;underline?:boolean;align?:"left"|"center"|"right";lineHeight?:number};
/** Draw PDF overlay text (multiline, styled) as a transparent PNG at the requested size. */
export async function renderPdfTextImage(text:string,size=28,color="#142033",style:PdfTextStyle={}):Promise<Uint8Array>{
 const canvas=document.createElement("canvas");
 const context=canvas.getContext("2d");
 if(!context)throw new Error("CANVAS_UNAVAILABLE");
 const safeSize=Math.max(6,Math.min(192,Number.isFinite(size)?size:28));
 const family=style.fontFamily||'-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
 const font=`${style.italic?"italic ":""}${style.bold?"700 ":""}${safeSize}px ${family}`;
 const lh=Math.max(1,Math.min(2.2,style.lineHeight||1.25));
 context.font=font;
 const lines=text.split("\n");
 const widths=lines.map(line=>context.measureText(line).width);
 const measured=Math.max(...widths,1);
 canvas.width=Math.max(32,Math.ceil(measured+20));
 canvas.height=Math.max(40,Math.ceil(safeSize*lh*lines.length+safeSize*.45));
 const draw=canvas.getContext("2d");
 if(!draw)throw new Error("CANVAS_UNAVAILABLE");
 draw.font=font;
 draw.fillStyle=/^#[0-9a-f]{6}$/i.test(color)?color:"#142033";
 draw.textBaseline="middle";
 lines.forEach((line,index)=>{
  const w=widths[index];
  const x=style.align==="center"?(canvas.width-w)/2:style.align==="right"?canvas.width-w-10:10;
  const y=safeSize*lh*(index+.5)+safeSize*.1;
  draw.fillText(line,x,y);
  if(style.underline&&line)draw.fillRect(x,y+safeSize*.42,w,Math.max(1.5,safeSize*.06));
 });
 const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("TEXT_RENDER_FAILED")),"image/png"));
 return new Uint8Array(await blob.arrayBuffer());
}
