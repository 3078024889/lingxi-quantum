import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
const require=createRequire(import.meta.url),pdf=require('pdf-lib');
const mod={exports:{}};
new Function('require','module','exports',ts.transpileModule(readFileSync(new URL('../lib/tools/shared/pdf-metadata.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(require,mod,mod.exports);
const secret='PRIVATE_AUTHOR_SHOULD_BE_REMOVED';
async function fixture(shared=false){
 const doc=await pdf.PDFDocument.create();doc.addPage([300,400]).drawText('Visible page content',{x:30,y:200,size:18});doc.setTitle('Private title');
 const author=doc.context.register(pdf.PDFString.of(secret));
 doc.context.lookup(doc.context.trailerInfo.Info,pdf.PDFDict).set(pdf.PDFName.of('Author'),author);
 if(shared){const annotation=doc.context.register(doc.context.obj({Type:'Annot',Subtype:'Text',Rect:[10,10,30,30],Contents:author}));doc.getPage(0).node.set(pdf.PDFName.of('Annots'),doc.context.obj([annotation]));}
 await doc.attach(new TextEncoder().encode('Preserve attachment payload'),'proof.txt');
 return doc.save();
}
function storedStrings(doc){return doc.context.enumerateIndirectObjects().flatMap(([,object])=>object instanceof pdf.PDFString||object instanceof pdf.PDFHexString?[object.decodeText()]:[])}

test('shared cleanup used by batch PDF also removes detached author values before saving',async()=>{
 const doc=await pdf.PDFDocument.load(await fixture(),{updateMetadata:false});
 mod.exports.clearPdfMetadata(doc);
 const output=await pdf.PDFDocument.load(await doc.save(),{updateMetadata:false});
 assert(!storedStrings(output).includes(secret));
 assert.equal(output.getPageCount(),1);
});

test('clearing PDF metadata removes detached indirect author values from the saved file',async()=>{
 const input=await fixture(),original=await pdf.PDFDocument.load(input,{updateMetadata:false});
 const result=await mod.exports.cleanPdfMetadata(input);
 const output=await pdf.PDFDocument.load(result.bytes,{updateMetadata:false});
 assert.deepEqual(result.after.fields,{});assert.equal(result.after.xmpStreams,0);
 assert(!storedStrings(output).includes(secret));assert.equal(output.getPageCount(),1);
 const streams=output.context.enumerateIndirectObjects().filter(([,o])=>o instanceof pdf.PDFRawStream&&o.dict.get(pdf.PDFName.of('Type'))===pdf.PDFName.of('EmbeddedFile'));
 assert.equal(streams.length,1);
 assert.equal(new TextDecoder().decode(pdf.decodePDFRawStream(streams[0][1]).decode()),'Preserve attachment payload');
 assert(output.getPage(0).node.get(pdf.PDFName.of('Contents')));
 const contents=doc=>doc.getPage(0).node.lookup(pdf.PDFName.of('Contents'),pdf.PDFArray).asArray().map(ref=>Array.from(pdf.decodePDFRawStream(doc.context.lookup(ref)).decode()));
 assert.deepEqual(contents(output),contents(original));
 assert.equal(output.getPage(0).node.Resources().lookup(pdf.PDFName.of('Font'),pdf.PDFDict).keys().length,1);
});

test('metadata cleanup preserves a shared value that is still visible in an annotation',async()=>{
 const result=await mod.exports.cleanPdfMetadata(await fixture(true));
 const output=await pdf.PDFDocument.load(result.bytes,{updateMetadata:false});
 assert.deepEqual(result.after.fields,{});
 const annotations=output.getPage(0).node.lookup(pdf.PDFName.of('Annots'),pdf.PDFArray);
 const annotation=annotations.lookup(0,pdf.PDFDict);
 assert.equal(annotation.lookup(pdf.PDFName.of('Contents'),pdf.PDFString).decodeText(),secret);
});

test('editable form values and widget appearance survive cleanup of a cyclic PDF object graph',async()=>{
 const doc=await pdf.PDFDocument.load(await fixture());
 const field=doc.getForm().createTextField('customer-note');field.setText('Keep form value');
 field.addToPage(doc.getPage(0),{x:20,y:50,width:250,height:30});
 const result=await mod.exports.cleanPdfMetadata(await doc.save());
 const output=await pdf.PDFDocument.load(result.bytes,{updateMetadata:false});
 assert.equal(output.getForm().getTextField('customer-note').getText(),'Keep form value');
 const annotations=output.getPage(0).node.lookup(pdf.PDFName.of('Annots'),pdf.PDFArray);
 const widget=annotations.lookup(0,pdf.PDFDict);
 assert.equal(widget.get(pdf.PDFName.of('Subtype')),pdf.PDFName.of('Widget'));
 assert(widget.lookup(pdf.PDFName.of('AP'),pdf.PDFDict).get(pdf.PDFName.of('N')));
});
