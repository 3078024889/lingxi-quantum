import {
  beginText, endText, PDFHexString, PDFName,
  setFontAndSize, setTextMatrix, showText,
} from 'pdf-lib';
import type { PDFDocument, PDFPage } from 'pdf-lib';

export type PdfSearchLine = { text: string; x: number; baseline: number; width: number; size: number };
type SearchPage = { page: PDFPage; lines: PdfSearchLine[] };

const byteHex = (value: number) => value.toString(16).padStart(2, '0').toUpperCase();
function unicodeHex(character: string) {
  return character.split('').map(unit => unit.charCodeAt(0).toString(16).padStart(4, '0')).join('').toUpperCase();
}

// The canvas paints the text. These Type 3 glyphs only carry searchable Unicode
// and approximate selection bounds, so they can share one non-painting procedure.
export function addPdfSearchableText(document: PDFDocument, pages: SearchPage[]) {
  const {context} = document;
  const characters = [...new Set(pages.flatMap(({lines}) => lines.flatMap(line => Array.from(line.text))))];
  if (!characters.length) return;
  const blankGlyph = context.register(context.flateStream('1000 0 0 0 1000 1000 d1'));
  const charactersByFont = new Map<string,{font: number; code: number}>();
  const fonts = [];
  for (let start = 0; start < characters.length; start += 255) {
    const group = characters.slice(start, start + 255);
    const names = group.map((_,index) => PDFName.of('g' + (index + 1)));
    const procedures = context.obj({});
    names.forEach(name => procedures.set(name,blankGlyph));
    const mappings = group.map((character,index) => {
      charactersByFont.set(character,{font:fonts.length,code:index + 1});
      return '<' + byteHex(index + 1) + '> <' + unicodeHex(character) + '>';
    });
    const ranges = [];
    for (let index = 0; index < mappings.length; index += 100) {
      const batch = mappings.slice(index,index + 100);
      ranges.push(batch.length + ' beginbfchar\n' + batch.join('\n') + '\nendbfchar');
    }
    const cmap = context.register(context.flateStream([
      '/CIDInit /ProcSet findresource begin','12 dict begin','begincmap',
      '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
      '/CMapName /LingxiTranslation def','/CMapType 2 def',
      '1 begincodespacerange','<01> <FF>','endcodespacerange',...ranges,
      'endcmap','CMapName currentdict /CMap defineresource pop','end','end',
    ].join('\n')));
    fonts.push(context.register(context.obj({
      Type:'Font',Subtype:'Type3',FontBBox:[0,0,1000,1000],FontMatrix:[.001,0,0,.001,0,0],
      FirstChar:1,LastChar:group.length,Widths:group.map(() => 1000),CharProcs:procedures,
      Resources:{},Encoding:{Type:'Encoding',Differences:[1,...names]},ToUnicode:cmap,
    })));
  }
  for (const {page,lines} of pages) {
    const resources = new Map<number,PDFName>();
    for (const {text,x,baseline,width,size} of lines) {
      const units = Array.from(text);
      if (!units.length || width <= 0) continue;
      const advance = width / units.length;
      for (let start = 0; start < units.length;) {
        const font = charactersByFont.get(units[start])!.font;
        let end = start;
        let encoded = '';
        while (end < units.length) {
          const character = charactersByFont.get(units[end])!;
          if (character.font !== font) break;
          encoded += byteHex(character.code);
          end++;
        }
        let name = resources.get(font);
        if (!name) {
          name = page.node.newFontDictionary('LXSearch',fonts[font]);
          resources.set(font,name);
        }
        page.pushOperators(beginText(),setFontAndSize(name,size),
          setTextMatrix(advance/size,0,0,1,x+start*advance,baseline),
          showText(PDFHexString.of(encoded)),endText());
        start = end;
      }
    }
  }
}
