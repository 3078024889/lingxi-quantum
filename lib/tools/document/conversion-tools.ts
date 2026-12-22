import { quotaToolSlug } from "../core-workspaces";
import { toolDisplayCategory } from "../display-taxonomy";
import { publicToolBySlug } from "../platform/tool-registry";

export function acceptsOfficeConversion(slug: string): boolean {
  const canonical = quotaToolSlug(slug);
  return Boolean(publicToolBySlug(canonical)) && (
    toolDisplayCategory(canonical) === "pdf" ||
    ["pdf-ocr", "pdf-redact", "pdf-protect", "pdf-permissions", "pdf-remove-metadata",
      "privacy-cleaner", "pptx-to-txt"].includes(canonical)
  );
}
