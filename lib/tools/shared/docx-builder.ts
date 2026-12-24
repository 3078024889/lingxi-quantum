import JSZip from "jszip";

function esc(s:string){return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}
function paragraph(text:string){
 const lines=String(text||"").split(/\n/);
 return lines.map(line=>`<w:p><w:r><w:t xml:space="preserve">${esc(line)}</w:t></w:r></w:p>`).join("");
}
export async function buildEditableDocx(pages:string[],name="document.docx"){
 const zip=new JSZip();
 zip.file("[Content_Types].xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`);
 zip.folder("_rels")!.file(".rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
 const body=pages.map((p,i)=>paragraph(p)+(i<pages.length-1?`<w:p><w:r><w:br w:type="page"/></w:r></w:p>`:"")).join("");
 zip.folder("word")!.file("document.xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="900" w:right="900" w:bottom="900" w:left="900"/></w:sectPr></w:body></w:document>`);
 const blob=await zip.generateAsync({type:"blob",mimeType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
 return {name,blob,mime:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",size:blob.size};
}
export async function buildVisualDocx(images:Array<{bytes:Uint8Array;width:number;height:number}>,name="visual.docx"){
 const zip=new JSZip();
 zip.file("[Content_Types].xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`);
 zip.folder("_rels")!.file(".rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
 const media=zip.folder("word")!.folder("media")!,rels:string[]=[];
 let body="";
 images.forEach((im,i)=>{
  const id=i+1;media.file(`page-${id}.png`,im.bytes);rels.push(`<Relationship Id="rId${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/page-${id}.png"/>`);
  const maxCx=5943600,ratio=im.height/Math.max(1,im.width),cx=maxCx,cy=Math.round(cx*ratio);
  body+=`<w:p><w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Page ${id}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="page-${id}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="rId${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>${i<images.length-1?`<w:p><w:r><w:br w:type="page"/></w:r></w:p>`:""}`;
 });
 zip.folder("word")!.folder("_rels")!.file("document.xml.rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join("")}</Relationships>`);
 zip.folder("word")!.file("document.xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720"/></w:sectPr></w:body></w:document>`);
 const blob=await zip.generateAsync({type:"blob",mimeType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
 return {name,blob,mime:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",size:blob.size};
}

// ---- Structured editable DOCX (headings / lists / tables / images) ----
import type {Block,Run} from "./pdf-layout";
export type DocxImage={bytes:Uint8Array;width:number;height:number};
function runXml(r:Run,base=22){
 const sz=r.size?Math.max(16,Math.min(72,Math.round(r.size*2))):base;
 return `<w:r><w:rPr><w:rFonts w:ascii="Calibri" w:eastAsia="Microsoft YaHei" w:hAnsi="Calibri"/>${r.bold?"<w:b/>":""}${r.italic?"<w:i/>":""}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr><w:t xml:space="preserve">${esc(r.text)}</w:t></w:r>`;
}
function imageXml(id:number,cx:number,cy:number){
 return `<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Image ${id}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="image-${id}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="rIdImg${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
}
export async function buildStructuredDocx(pages:Block[][],images:DocxImage[],name="document.docx",opts:{header?:string;footer?:string}={}){
 const zip=new JSZip();
 const rels:string[]=[];let body="";
 const maxCx=5943600;
 pages.forEach((blocks,pi)=>{
  for(const b of blocks){
   if(b.kind==="heading")body+=`<w:p><w:pPr><w:pStyle w:val="Heading${b.level}"/><w:keepNext/></w:pPr>${b.runs.map(r=>runXml({...r,bold:true})).join("")}</w:p>`;
   else if(b.kind==="paragraph")body+=`<w:p><w:pPr><w:spacing w:after="120" w:line="360" w:lineRule="auto"/>${b.align?`<w:jc w:val="${b.align}"/>`:""}</w:pPr>${b.runs.map(r=>runXml(r)).join("")}</w:p>`;
   else if(b.kind==="list")for(const item of b.items)body+=`<w:p><w:pPr><w:pStyle w:val="${b.ordered?"ListNumber":"ListBullet"}"/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="${b.ordered?2:1}"/></w:numPr></w:pPr>${item.map(r=>runXml(r)).join("")}</w:p>`;
   else if(b.kind==="table"){
    const cols=Math.max(1,...b.rows.map(r=>r.length)),cw=Math.floor(9360/cols);
    body+=`<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>${["top","left","bottom","right","insideH","insideV"].map(x=>`<w:${x} w:val="single" w:sz="4" w:color="B0B7C3"/>`).join("")}</w:tblBorders></w:tblPr>${b.rows.map((row,ri)=>`<w:tr>${Array.from({length:cols},(_,c)=>`<w:tc><w:tcPr><w:tcW w:w="${cw}" w:type="dxa"/>${ri===0?'<w:shd w:fill="EEF2F7"/>':""}</w:tcPr><w:p>${runXml({text:row[c]||"",bold:ri===0})}</w:p></w:tc>`).join("")}</w:tr>`).join("")}</w:tbl><w:p/>`;
   }
   else if(b.kind==="image"){
    const im=images[b.imageIndex];if(!im)continue;
    const cx=Math.min(maxCx,Math.round(b.widthPt*12700)||maxCx),cy=Math.round(cx*(b.heightPt/Math.max(1,b.widthPt)));
    body+=imageXml(b.imageIndex+1,cx,Math.min(cy,8000000));
   }
  }
  if(pi<pages.length-1)body+=`<w:p><w:r><w:br w:type="page"/></w:r></w:p>`;
 });
 const media=zip.folder("word")!.folder("media")!;
 images.forEach((im,i)=>{media.file(`image-${i+1}.png`,im.bytes);rels.push(`<Relationship Id="rIdImg${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image-${i+1}.png"/>`)});
 const hdr=opts.header?`<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="center"/></w:pPr>${runXml({text:opts.header,size:9})}</w:p></w:hdr>`:"";
 const ftr=opts.footer?`<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="center"/></w:pPr>${runXml({text:opts.footer,size:9})}</w:p></w:ftr>`:"";
 if(hdr){zip.folder("word")!.file("header1.xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${hdr}`);rels.push(`<Relationship Id="rIdHdr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>`)}
 if(ftr){zip.folder("word")!.file("footer1.xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${ftr}`);rels.push(`<Relationship Id="rIdFtr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>`)}
 rels.push(`<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`,`<Relationship Id="rIdNum" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>`);
 zip.file("[Content_Types].xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>${hdr?'<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>':""}${ftr?'<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>':""}</Types>`);
 zip.folder("_rels")!.file(".rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
 zip.folder("word")!.folder("_rels")!.file("document.xml.rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join("")}</Relationships>`);
 const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:rFonts w:ascii="Calibri" w:eastAsia="Microsoft YaHei"/><w:sz w:val="22"/></w:rPr></w:style>${[1,2,3].map(n=>`<w:style w:type="paragraph" w:styleId="Heading${n}"><w:name w:val="heading ${n}"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="${360-60*n}" w:after="160"/><w:outlineLvl w:val="${n-1}"/></w:pPr><w:rPr><w:b/><w:sz w:val="${36-4*n}"/></w:rPr></w:style>`).join("")}<w:style w:type="paragraph" w:styleId="ListBullet"><w:name w:val="List Bullet"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="420" w:hanging="240"/></w:pPr></w:style><w:style w:type="paragraph" w:styleId="ListNumber"><w:name w:val="List Number"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="420" w:hanging="240"/></w:pPr></w:style></w:styles>`;
 zip.folder("word")!.file("styles.xml",styles);
 const numbering=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:pPr><w:ind w:left="420" w:hanging="240"/></w:pPr></w:lvl></w:abstractNum><w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/><w:pPr><w:ind w:left="420" w:hanging="240"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num></w:numbering>`;
 zip.folder("word")!.file("numbering.xml",numbering);
 zip.folder("word")!.file("document.xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${body}<w:sectPr>${hdr?'<w:headerReference w:type="default" r:id="rIdHdr"/>':""}${ftr?'<w:footerReference w:type="default" r:id="rIdFtr"/>':""}<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="900" w:right="900" w:bottom="900" w:left="900"/></w:sectPr></w:body></w:document>`);
 const blob=await zip.generateAsync({type:"blob",mimeType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
 return {name,blob,mime:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",size:blob.size};
}
