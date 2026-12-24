/** Draw PDF overlay text at the requested font size even after canvas resize resets context state. */
export async function renderPdfTextImage(text:string,size=28,color="#142033"):Promise<Uint8Array>{
 const canvas=document.createElement("canvas");
 const context=canvas.getContext("2d");
 if(!context)throw new Error("CANVAS_UNAVAILABLE");
 const safeSize=Math.max(6,Math.min(192,Number.isFinite(size)?size:28));
 const font=`${safeSize}px -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif`;
 context.font=font;
 const lines=text.split("\n");
 const measured=Math.max(...lines.map(line=>context.measureText(line).width),1);
 canvas.width=Math.max(32,Math.ceil(measured+20));
 canvas.height=Math.max(40,Math.ceil(safeSize*1.7*lines.length));
 const draw=canvas.getContext("2d");
 if(!draw)throw new Error("CANVAS_UNAVAILABLE");
 // Changing canvas width or height resets text styles to the browser default.
 draw.font=font;
 draw.fillStyle=/^#[0-9a-f]{6}$/i.test(color)?color:"#142033";
 draw.textBaseline="middle";
 lines.forEach((line,index)=>draw.fillText(line,10,safeSize*0.85+index*safeSize*1.7));
 const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("TEXT_RENDER_FAILED")),"image/png"));
 return new Uint8Array(await blob.arrayBuffer());
}
