/** Jurisdiction codes aligned with SOURCE_CATALOG.md §4 */
export const UAT_JURISDICTIONS = [
  { code: "ID", label: "Indonesia" },
  { code: "SG", label: "Singapore" },
  { code: "MY", label: "Malaysia" },
  { code: "AU", label: "Australia" },
  { code: "US", label: "United States" },
  { code: "EU", label: "European Union" },
] as const;

export type JurisdictionCode = (typeof UAT_JURISDICTIONS)[number]["code"];

export function docJurisdiction(doc: {
  metadata?: Record<string, unknown>;
  framework?: string;
  title?: string;
}): string | undefined {
  const fromMeta = doc.metadata?.jurisdiction;
  if (typeof fromMeta === "string" && fromMeta.trim()) {
    return fromMeta.trim().toUpperCase();
  }
  // Legacy fallback: docs ingested before `metadata.jurisdiction` rolled out may
  // encode the code in a `[XX]` title prefix. Warn so we know when this still fires
  // and can schedule a one-shot backfill of `metadata.jurisdiction`.
  const match = doc.title?.match(/^\[([A-Z]{2})\]/);
  if (match?.[1]) {
    if (typeof console !== "undefined") {
      console.warn(
        `[docJurisdiction] fallback to title regex for "${doc.title}" — metadata.jurisdiction missing`,
      );
    }
    return match[1];
  }
  return undefined;
}
