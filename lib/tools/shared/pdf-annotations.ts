import {PDFDict, PDFDocument, PDFName} from 'pdf-lib';

/** Remove comments while keeping form widgets and document navigation usable. */
export async function removePdfComments(bytes: ArrayBuffer | Uint8Array): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, {ignoreEncryption: false});
  for (const page of doc.getPages()) {
    const annotations = page.node.Annots();
    if (!annotations) continue;
    const retained = annotations.asArray().filter(reference => {
      const annotation = doc.context.lookup(reference);
      if (!(annotation instanceof PDFDict)) return true;
      const subtype = annotation.get(PDFName.of('Subtype'));
      // Unknown entries are retained rather than risking unrelated document data.
      return !(subtype instanceof PDFName) || subtype === PDFName.of('Widget') || subtype === PDFName.of('Link');
    });
    if (retained.length === annotations.size()) continue;
    if (retained.length) page.node.set(PDFName.of('Annots'), doc.context.obj(retained));
    else page.node.delete(PDFName.of('Annots'));
  }
  return doc.save();
}
