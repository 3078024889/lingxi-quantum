"use client";

import {openBoundedArchive,readArchiveText} from '@/lib/files/bounded-archive';
const DRAWING_NAMESPACES = [
  "http://schemas.openxmlformats.org/drawingml/2006/main",
  "http://purl.oclc.org/ooxml/drawingml/main",
];

function xmlText(xml: string) {
  const document = new DOMParser().parseFromString(xml, "application/xml");
  if (document.getElementsByTagName("parsererror").length) throw new Error("PPTX_XML_INVALID");
  const isDrawing = (element: Element) => DRAWING_NAMESPACES.includes(element.namespaceURI ?? "");
  const paragraphs = Array.from(document.getElementsByTagNameNS("*", "p")).filter(isDrawing);
  return paragraphs.map(paragraph => Array.from(paragraph.children).map(element => {
    if (!isDrawing(element)) return "";
    if (element.localName === "br") return "\n";
    if (element.localName !== "r" && element.localName !== "fld") return "";
    return Array.from(element.children)
      .filter(child => isDrawing(child) && child.localName === "t")
      .map(child => child.textContent ?? "").join("");
  }).join("")).join("\n");
}

export async function pptxToText(file: File) {
  const zip = await openBoundedArchive(file);
  const slides = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)/i)?.[1] || 0);
      const nb = Number(b.match(/slide(\d+)/i)?.[1] || 0);
      return na - nb;
    });

  if (!slides.length) throw new Error("PPTX_SLIDES_MISSING");

  const blocks: string[] = [];
  let hasText = false;
  for (let i = 0; i < slides.length; i++) {
    const xml = await readArchiveText(zip,slides[i]);
    if (!xml) continue;
    const text = xmlText(xml);
    if (text.trim()) hasText = true;
    blocks.push(`# Slide ${i + 1}\n${text}`);
  }

  const text = blocks.join("\n\n").trim();
  if (!hasText) throw new Error("PPTX_NO_TEXT");

  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  return {
    name: `${file.name.replace(/\.pptx$/i, "") || "presentation"}.txt`,
    blob,
    slides: slides.length,
    characters: text.length,
  };
}
