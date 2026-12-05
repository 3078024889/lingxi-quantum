import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {PDFArray, PDFDocument, PDFDict, PDFHexString, PDFName, PDFRawStream, PDFString} from 'pdf-lib';

const require = createRequire(import.meta.url);
function loadEngine(filename, resolve = require) {
  const exports = {};
  const source = readFileSync(new URL('../lib/tools/shared/' + filename, import.meta.url), 'utf8');
  const {outputText} = ts.transpileModule(source, {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
  });
  new Function('exports', 'require', outputText)(exports, resolve);
  return exports;
}
const metadata = loadEngine('pdf-metadata.ts');
const engine = loadEngine('pdf-annotations.ts', name => name === './pdf-metadata' ? metadata : require(name));

test('comment cleanup preserves filled form widgets and links after saving and reopening', async () => {
  const source = await PDFDocument.create();
  const page = source.addPage([500, 700]);
  await source.attach(new Uint8Array([76, 88, 70]), 'keep.txt', {mimeType: 'text/plain'});
  const form = source.getForm();
  const field = form.createTextField('customer');
  field.setText('Sample Customer');
  field.addToPage(page, {x: 50, y: 550, width: 300, height: 30});
  const checkbox = form.createCheckBox('accepted');
  checkbox.addToPage(page, {x: 50, y: 500, width: 20, height: 20});
  checkbox.check();
  const link = source.context.register(source.context.obj({
    Type: 'Annot', Subtype: 'Link', Rect: [50, 450, 250, 470],
    A: {S: 'URI', URI: PDFString.of('https://example.com/pdf-audit')},
  }));
  page.node.addAnnot(link);
  for (const subtype of ['Text', 'Highlight', 'Stamp', 'Popup']) {
    page.node.addAnnot(source.context.register(source.context.obj({
      Type: 'Annot', Subtype: subtype, Rect: [50, 400, 100, 420], Contents: PDFString.of('Remove comment'),
    })));
  }
  const cleaned = await PDFDocument.load(await engine.removePdfComments(await source.save()));
  const annotations = cleaned.getPage(0).node.Annots().asArray().map(ref => cleaned.context.lookup(ref, PDFDict));
  assert.deepEqual(annotations.map(a => a.get(PDFName.of('Subtype')).toString()), ['/Widget', '/Widget', '/Link']);
  const orphanComment = cleaned.context.enumerateIndirectObjects().some(([, value]) =>
    value instanceof PDFDict && value.get(PDFName.of('Contents')) instanceof PDFString &&
    value.get(PDFName.of('Contents')).decodeText() === 'Remove comment');
  assert.equal(orphanComment, false, 'Deleted comments are absent from the saved objects');
  const attachments = cleaned.catalog.lookup(PDFName.of('Names'), PDFDict);
  const embeddedFiles = attachments.lookup(PDFName.of('EmbeddedFiles'), PDFDict);
  const names = embeddedFiles.lookup(PDFName.of('Names'), PDFArray);
  assert.equal(names.lookup(0, PDFHexString).decodeText(), 'keep.txt');
  const fileSpec = names.lookup(1, PDFDict);
  const streams = fileSpec.lookup(PDFName.of('EF'), PDFDict);
  assert.ok(streams.lookup(PDFName.of('F')) instanceof PDFRawStream);
  assert.equal(cleaned.getForm().getTextField('customer').getText(), 'Sample Customer');
  assert.equal(cleaned.getForm().getCheckBox('accepted').isChecked(), true);
  for (const widget of annotations.slice(0, 2)) assert.ok(widget.get(PDFName.of('AP')), 'Visible form appearance retained');
  assert.equal(annotations[2].lookup(PDFName.of('A'), PDFDict).get(PDFName.of('URI')).decodeText(), 'https://example.com/pdf-audit');
});

test('pages without comments and unknown annotation entries retain geometry and values', async () => {
  const source = await PDFDocument.create();
  source.addPage([320, 480]);
  const second = source.addPage([600, 400]);
  second.node.addAnnot(source.context.register(source.context.obj({Rect: [1, 2, 3, 4], CustomData: PDFString.of('Keep unknown data')})));
  const cleaned = await PDFDocument.load(await engine.removePdfComments(await source.save()));
  assert.deepEqual(cleaned.getPages().map(p => p.getSize()), [{width: 320, height: 480}, {width: 600, height: 400}]);
  assert.equal(cleaned.getPage(0).node.Annots()?.size() ?? 0, 0);
  const retained = cleaned.getPage(1).node.Annots().lookup(0, PDFDict);
  assert.equal(retained.get(PDFName.of('CustomData')).decodeText(), 'Keep unknown data');
});
