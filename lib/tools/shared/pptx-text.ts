"use client";

import {openBoundedArchive,readArchiveText} from '@/lib/files/bounded-archive';
const DRAWING_NAMESPACES = [
  "http://schemas.openxmlformats.org/drawingml/2006/main",
  "http://purl.oclc.org/ooxml/drawingml/main",
];

const PRESENTATION_NAMESPACES = [
  "http://schemas.openxmlformats.org/presentationml/2006/main",
  "http://purl.oclc.org/ooxml/presentationml/main",
];
const RELATIONSHIP_NAMESPACES = [
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
  "http://purl.oclc.org/ooxml/officeDocument/relationships",
];

function parseXml(xml: string) {
  const document = new DOMParser().parseFromString(xml, "application/xml");
  if (document.getElementsByTagName("parsererror").length) throw new Error("PPTX_XML_INVALID");
  return document;
}

function xmlText(xml: string) {
  const document = parseXml(xml);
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

async function slidePaths(zip: Awaited<ReturnType<typeof openBoundedArchive>>) {
  const xml = await readArchiveText(zip, "ppt/presentation.xml");
  if (xml === undefined) {
    // Some minimal archives only contain numbered slide parts.
    return Object.keys(zip.files)
      .filter(name => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
      .sort((a,b) => Number(a.match(/slide(\d+)/i)?.[1]) - Number(b.match(/slide(\d+)/i)?.[1]));
  }

  const presentation = parseXml(xml);
  const list = Array.from(presentation.documentElement.children).find(element =>
    element.localName === "sldIdLst" && PRESENTATION_NAMESPACES.includes(element.namespaceURI ?? ""));
  if (!list) return [];
  const ids = Array.from(list.children).filter(element =>
    element.localName === "sldId" && element.namespaceURI === list.namespaceURI);
  if (!ids.length) return [];

  const relationshipsXml = await readArchiveText(zip, "ppt/_rels/presentation.xml.rels");
  if (!relationshipsXml) throw new Error("PPTX_SLIDE_RELATIONSHIPS_INVALID");
  const relationships = parseXml(relationshipsXml);
  const targets = new Map<string, string>();
  for (const rel of Array.from(relationships.getElementsByTagNameNS(
    "http://schemas.openxmlformats.org/package/2006/relationships", "Relationship"))) {
    if (!RELATIONSHIP_NAMESPACES.some(ns => rel.getAttribute("Type") === `${ns}/slide`)) continue;
    if (rel.getAttribute("TargetMode") === "External") continue;
    const id = rel.getAttribute("Id");
    const target = rel.getAttribute("Target");
    if (!id || !target || targets.has(id)) throw new Error("PPTX_SLIDE_RELATIONSHIPS_INVALID");
    const url = new URL(target, "https://package.invalid/ppt/presentation.xml");
    if (url.origin !== "https://package.invalid" || url.search || url.hash) continue;
    targets.set(id, decodeURIComponent(url.pathname.slice(1)));
  }
  return ids.map(element => {
    const id = RELATIONSHIP_NAMESPACES.map(ns => element.getAttributeNS(ns, "id")).find(Boolean);
    const path = id && targets.get(id);
    if (!path || !zip.file(path)) throw new Error("PPTX_SLIDE_RELATIONSHIPS_INVALID");
    return path;
  });
}

export async function pptxToText(file: File) {
  const zip = await openBoundedArchive(file);
  const slides = await slidePaths(zip);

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
