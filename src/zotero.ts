import type { CitationResult, PdfLink, PluginSettings, ZoteroCreator, ZoteroItem } from "./types";

export const DEFAULT_NOTE_FIELDS = ["title", "author", "date", "links"];
export const DEFAULT_PRIMARY_PDF_EXCLUDE_TERMS = ["supplement", "suppluementary", "appendix", "solutions"];

const EXTRA_NOTE_FIELDS = ["links"];

const FALLBACK_ZOTERO_NATIVE_FIELDS = [
  "title",
  "author",
  "abstractNote",
  "publicationTitle",
  "volume",
  "issue",
  "pages",
  "date",
  "series",
  "seriesTitle",
  "seriesText",
  "journalAbbreviation",
  "language",
  "DOI",
  "ISSN",
  "ISBN",
  "shortTitle",
  "url",
  "accessDate",
  "archive",
  "archiveLocation",
  "libraryCatalog",
  "callNumber",
  "rights",
  "extra",
  "creators",
  "editor",
  "translator",
  "publisher",
  "place",
  "proceedingsTitle",
  "conferenceName",
  "websiteTitle",
  "blogTitle",
  "bookTitle",
  "bookAuthor",
  "edition",
  "numPages",
  "numberOfVolumes",
  "reportType",
  "reportNumber",
  "institution",
  "thesisType",
  "university",
  "court",
  "caseName",
  "docketNumber",
  "dateDecided",
  "programmingLanguage",
  "versionNumber",
  "system",
  "company",
  "medium",
  "type",
  "genre",
  "format",
  "runningTime",
  "network",
  "episodeNumber",
  "seasonNumber",
  "distributor",
  "country",
  "assignee",
  "patentNumber",
  "priorityNumbers",
  "issueDate",
  "filingDate",
  "applicationNumber",
  "legalStatus",
  "citationKey",
  "itemType",
  "dateAdded",
  "dateModified",
];

const FALLBACK_SETTINGS: PluginSettings = {
  zoteroBaseUrl: "http://127.0.0.1:23119",
  zoteroDataDir: "",
  zoteroLibrary: "personal",
  zoteroGroupId: "",
  libraryPath: "/api/users/0",
  maxResults: 12,
  autoCreatePage: true,
  noteFields: DEFAULT_NOTE_FIELDS,
  noteFieldOrder: DEFAULT_NOTE_FIELDS.join("\n"),
  primaryPdfExcludeTerms: DEFAULT_PRIMARY_PDF_EXCLUDE_TERMS.join("\n"),
};

const CITATION_KEY_RE = /^\s*(?:citation key|bibtex key|citekey)\s*:\s*(.+?)\s*$/im;

export function normalizeSettings(settings: Partial<PluginSettings> | undefined): PluginSettings {
  const merged = { ...FALLBACK_SETTINGS, ...(settings ?? {}) };
  return {
    ...merged,
    zoteroBaseUrl: trimTrailingSlash(merged.zoteroBaseUrl || FALLBACK_SETTINGS.zoteroBaseUrl),
    zoteroDataDir: trimTrailingSlash(merged.zoteroDataDir || ""),
    zoteroLibrary: merged.zoteroLibrary === "group" ? "group" : "personal",
    zoteroGroupId: String(merged.zoteroGroupId || "").trim(),
    libraryPath: resolveLibraryPath(merged),
    maxResults: Math.max(1, Math.min(Number(merged.maxResults) || FALLBACK_SETTINGS.maxResults, 50)),
    autoCreatePage: merged.autoCreatePage !== false,
    noteFields: normalizeNoteFields(merged.noteFields),
    noteFieldOrder: String(merged.noteFieldOrder || FALLBACK_SETTINGS.noteFieldOrder),
    primaryPdfExcludeTerms: String(merged.primaryPdfExcludeTerms || FALLBACK_SETTINGS.primaryPdfExcludeTerms),
  };
}

export async function getNoteFieldChoices(settings: PluginSettings): Promise<string[]> {
  try {
    const schema = await requestZotero<ZoteroSchema>(`${settings.zoteroBaseUrl}/api/schema`);
    const nativeFields = new Set<string>();

    for (const itemType of schema.itemTypes ?? []) {
      for (const field of itemType.fields ?? []) {
        nativeFields.add(field.field);
      }
      for (const creatorType of itemType.creatorTypes ?? []) {
        nativeFields.add(creatorType.creatorType);
      }
    }

    return sortNoteFieldChoices([...nativeFields, ...EXTRA_NOTE_FIELDS]);
  } catch {
    return sortNoteFieldChoices([...FALLBACK_ZOTERO_NATIVE_FIELDS, ...EXTRA_NOTE_FIELDS]);
  }
}

export async function searchZoteroItems(query: string, settings: PluginSettings): Promise<CitationResult[]> {
  const normalizedQuery = query.trim();
  if (!normalizedQuery) return [];

  const items = await requestZotero<ZoteroItem[]>(
    `${settings.zoteroBaseUrl}${settings.libraryPath}/items?${new URLSearchParams({
      q: normalizedQuery,
      itemQ: normalizedQuery,
      itemType: "-attachment",
      format: "json",
      limit: String(Math.max(settings.maxResults * 4, 24)),
      include: "data",
      sort: "dateModified",
      direction: "desc",
    })}`,
  );

  const candidates = items
    .map(toCitationResult)
    .filter((item): item is CitationResult => Boolean(item?.citationKey && item.title))
    .sort((left, right) => scoreMatch(right, normalizedQuery) - scoreMatch(left, normalizedQuery));

  return candidates.slice(0, settings.maxResults);
}

export async function findPdfLinks(item: CitationResult, settings: PluginSettings): Promise<PdfLink[]> {
  try {
    const children = await requestZotero<ZoteroItem[]>(
      `${settings.zoteroBaseUrl}${settings.libraryPath}/items/${encodeURIComponent(
        item.zoteroKey,
      )}/children?${new URLSearchParams({
        format: "json",
        include: "data",
      })}`,
    );

    return children.filter(isPdfAttachment).map(toPdfLink);
  } catch {
    return [];
  }
}

export function selectPrimaryPdfLink(pdfLinks: PdfLink[], settings: PluginSettings): PdfLink | undefined {
  const excludeTerms = parsePdfExcludeTerms(settings.primaryPdfExcludeTerms);
  const filteredLinks = pdfLinks.filter((pdf) => !containsExcludedTerm(pdf.searchableText, excludeTerms));
  return filteredLinks[0] ?? pdfLinks[0];
}

function toCitationResult(item: ZoteroItem): CitationResult | undefined {
  const citationKey = extractCitationKey(item);
  const title = item.data.title?.trim();
  if (!citationKey || !title) return undefined;

  return {
    zoteroKey: item.key,
    citationKey,
    title,
    authors: formatCreators(item.data.creators ?? []),
    date: item.data.date ?? item.data.year ?? "",
    zoteroLink: `zotero://select/library/items/${item.key}`,
    fields: { ...item.data },
  };
}

function extractCitationKey(item: ZoteroItem): string | undefined {
  const direct = item.data.citationKey?.trim();
  if (direct) return direct;

  const match = item.data.extra?.match(CITATION_KEY_RE);
  if (match?.[1]) return match[1].trim();

  return item.key;
}

function formatCreators(creators: ZoteroCreator[]): string {
  return creators
    .filter((creator) => creator.creatorType !== "editor")
    .slice(0, 8)
    .map((creator) => creator.name ?? [creator.firstName, creator.lastName].filter(Boolean).join(" "))
    .filter(Boolean)
    .join(", ");
}

function isPdfAttachment(item: ZoteroItem): boolean {
  const title = item.data.title?.toLowerCase() ?? "";
  const filename = item.data.filename?.toLowerCase() ?? "";
  const contentType = typeof item.data.contentType === "string" ? item.data.contentType.toLowerCase() : "";

  return (
    item.data.itemType === "attachment" &&
    (contentType === "application/pdf" || filename.endsWith(".pdf") || title.includes("pdf"))
  );
}

function getPdfDisplayName(item: ZoteroItem): string {
  const filename = item.data.filename?.trim();
  if (filename) return stripPdfExtension(filename);

  const title = item.data.title?.trim();
  if (title) return stripPdfExtension(title);

  return item.key;
}

function toPdfLink(item: ZoteroItem): PdfLink {
  return {
    title: getPdfDisplayName(item),
    url: `zotero://open-pdf/library/items/${item.key}`,
    searchableText: getPdfSearchableText(item),
  };
}

function getPdfSearchableText(item: ZoteroItem): string {
  return [
    item.data.title,
    item.data.filename,
    item.data.path,
    item.data.note,
    item.data.tags,
    item.data.extra,
    item.key,
  ]
    .map((value) => formatSearchableValue(value))
    .filter(Boolean)
    .join(" ");
}

function formatSearchableValue(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(formatSearchableValue).join(" ");
  if (typeof value === "object") return Object.values(value as Record<string, unknown>).map(formatSearchableValue).join(" ");
  return String(value);
}

function parsePdfExcludeTerms(value: string): string[] {
  return value
    .split(/[\n,]/)
    .map((term) => term.trim().toLowerCase())
    .filter(Boolean);
}

function containsExcludedTerm(value: string, excludeTerms: string[]): boolean {
  const haystack = value.toLowerCase();
  return excludeTerms.some((term) => haystack.includes(term));
}

function stripPdfExtension(value: string): string {
  return value.replace(/\.pdf$/i, "");
}

function scoreMatch(item: CitationResult, query: string): number {
  const needle = query.toLowerCase();
  const citationKey = item.citationKey.toLowerCase();
  const title = item.title.toLowerCase();
  const authors = item.authors.toLowerCase();

  if (citationKey === needle) return 1000;
  if (citationKey.startsWith(needle)) return 900;
  if (citationKey.includes(needle)) return 800;
  if (title.startsWith(needle)) return 600;
  if (title.includes(needle)) return 500;
  if (authors.includes(needle)) return 300;
  return 0;
}

async function requestZotero<T extends {}>(url: string): Promise<T> {
  const request = globalThis.logseq?.Request;
  if (request?._request) {
    try {
      return await request._request<T, { url: string; method: "GET"; headers: Record<string, string>; returnType: "json" }>({
        url,
        method: "GET",
        headers: { Accept: "application/json" },
        returnType: "json",
      });
    } catch (error) {
      throw normalizeRequestError(error, url);
    }
  }

  try {
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error(formatZoteroError(url, response.status, body));
    }
    return response.json();
  } catch (error) {
    throw normalizeRequestError(error, url);
  }
}

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

function normalizePath(value: string): string {
  const path = value.trim() || FALLBACK_SETTINGS.libraryPath;
  return path.startsWith("/") ? path.replace(/\/+$/, "") : `/${path.replace(/\/+$/, "")}`;
}

function resolveLibraryPath(settings: Partial<PluginSettings>): string {
  if (settings.zoteroLibrary === "group") {
    const groupId = String(settings.zoteroGroupId || "").trim();
    if (groupId) return `/api/groups/${encodeURIComponent(groupId)}`;
  }

  if (settings.zoteroLibrary === "personal") {
    return FALLBACK_SETTINGS.libraryPath;
  }

  return normalizePath(settings.libraryPath || FALLBACK_SETTINGS.libraryPath);
}

function normalizeNoteFields(value: unknown): PluginSettings["noteFields"] {
  if (!Array.isArray(value)) return FALLBACK_SETTINGS.noteFields;
  const fields = value.filter((field): field is string => typeof field === "string" && field.trim().length > 0);
  return fields.length ? fields : FALLBACK_SETTINGS.noteFields;
}

function sortNoteFieldChoices(fields: string[]): string[] {
  const uniqueFields = [...new Set(fields)].filter(Boolean);
  const defaultFields = DEFAULT_NOTE_FIELDS.filter((field) => uniqueFields.includes(field));
  const remainingFields = uniqueFields
    .filter((field) => !DEFAULT_NOTE_FIELDS.includes(field))
    .sort((left, right) => left.localeCompare(right));

  return [...defaultFields, ...remainingFields];
}

function normalizeRequestError(error: unknown, url: string): Error {
  if (error instanceof Error) {
    if (error.message.includes("Local API is not enabled")) {
      return new Error(formatZoteroError(url, 403, error.message));
    }
    if (error.message.startsWith("Zotero request failed")) return error;
    return new Error(`Cannot reach Zotero at ${url}. ${error.message}`);
  }

  const message = typeof error === "string" ? error : JSON.stringify(error);
  return new Error(`Cannot reach Zotero at ${url}. ${message}`);
}

function formatZoteroError(url: string, status: number, body: string): string {
  const reason = body.trim();
  if (status === 403 && reason.includes("Local API is not enabled")) {
    return `Zotero Local API is disabled. Enable it in Zotero settings, then retry. URL: ${url}`;
  }

  return `Zotero request failed (${status}) at ${url}${reason ? `: ${reason}` : ""}`;
}

type ZoteroSchema = {
  itemTypes?: Array<{
    fields?: Array<{ field: string; baseField?: string }>;
    creatorTypes?: Array<{ creatorType: string; primary?: boolean }>;
  }>;
};
