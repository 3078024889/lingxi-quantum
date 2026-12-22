import type { PDFPage } from 'pdf-lib';

/** Translate a point on the visible, rotated page to PDF user-space coordinates. */
export function pdfPageView(page: PDFPage) {
  const media = page.getMediaBox();
  const crop = page.getCropBox();
  const left = Math.max(media.x, crop.x);
  const bottom = Math.max(media.y, crop.y);
  const right = Math.min(media.x + media.width, crop.x + crop.width);
  const top = Math.min(media.y + media.height, crop.y + crop.height);
  const box = right > left && top > bottom
    ? { x: left, y: bottom, width: right - left, height: top - bottom }
    : media;
  const turn = ((page.getRotation().angle % 360) + 360) % 360;
  const sideways = turn === 90 || turn === 270;
  return {
    width: sideways ? box.height : box.width,
    height: sideways ? box.width : box.height,
    turn,
    toPdf(x: number, y: number) {
      switch (turn) {
        case 90: return { x: box.x + y, y: box.y + x };
        case 180: return { x: box.x + box.width - x, y: box.y + y };
        case 270: return { x: box.x + box.width - y, y: box.y + box.height - x };
        default: return { x: box.x + x, y: box.y + box.height - y };
      }
    },
  };
}
