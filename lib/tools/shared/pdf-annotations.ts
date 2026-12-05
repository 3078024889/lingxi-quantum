import {PDFDict, PDFDocument, PDFName} from 'pdf-lib';
import {discardUnreachableObjects} from './pdf-metadata';

/** Remove comments while keeping form widgets and document navigation usable. */
export async function removePdfComments(bytes: ArrayBuffer | Uint8Array): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, {ignoreEncryption: false});
  const annotationKey = PDFName.of('Annots');
  let removedComments = false;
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
    if (retained.length < annotations.size()) removedComments = true;
    if (!retained.length) page.node.delete(annotationKey);
    else if (retained.length < annotations.size()) page.node.set(annotationKey, doc.context.obj(retained));
  }
  if (removedComments) discardUnreachableObjects(doc);
  return doc.save();
}
