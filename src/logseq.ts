import type { CitationResult, PluginSettings } from "./types";
import { DEFAULT_NOTE_FIELDS } from "./zotero";
import { findPdfLinks } from "./zotero";
import { selectPrimaryPdfLink } from "./zotero";

export async function insertCitation(item: CitationResult, settings: PluginSettings): Promise<void> {
  await logseq.Editor.insertAtEditingCursor(`[[@${item.citationKey}]]`);

  if (settings.autoCreatePage) {
    await ensureCitationPage(item, settings);
  }
}

export async function ensureCitationPage(item: CitationResult, settings: PluginSettings): Promise<void> {
  const pageName = `@${item.citationKey}`;
  const existing = await logseq.Editor.getPage(pageName);
  if (existing) return;

  const pdfLinks = item.pdfLinks ?? (await findPdfLinks(item, settings));

  await logseq.Editor.createPage(pageName, {}, { redirect: false, createFirstBlock: false });

  const block = buildCitationPageBlock(item, settings, pdfLinks);
  if (block) await logseq.Editor.appendBlockInPage(pageName, block);

  await appendAttachmentsBlocks(pageName, pdfLinks);
}

function buildCitationPageBlock(
  item: CitationResult,
  settings: PluginSettings,
  pdfLinks: CitationResult["pdfLinks"],
): string {
  const selectedFields = new Set(settings.noteFields);
  const orderedFields = resolveFieldOrder(settings).filter((field) => selectedFields.has(field));

  return orderedFields
    .map((field) => formatNoteField(field, item, pdfLinks ?? [], settings))
    .filter(Boolean)
    .join("\n");
}

function resolveFieldOrder(settings: PluginSettings): string[] {
  const explicitOrder = settings.noteFieldOrder
    .split(/[\n,]/)
    .map((field) => field.trim())
    .filter(Boolean);

  const selectedFields = settings.noteFields.length ? settings.noteFields : DEFAULT_NOTE_FIELDS;
  const ordered = explicitOrder.filter((field) => selectedFields.includes(field));
  const unordered = selectedFields.filter((field) => !ordered.includes(field));

  return [...ordered, ...unordered];
}

function formatNoteField(
  field: string,
  item: CitationResult,
  pdfLinks: NonNullable<CitationResult["pdfLinks"]>,
  settings: PluginSettings,
): string {
  if (field === "links") {
    const links = [`[zotero](${item.zoteroLink})`];
    const primaryPdf = selectPrimaryPdfLink(pdfLinks, settings);
    if (primaryPdf) links.push(`[pdf](${primaryPdf.url})`);
    return `Link:: ${links.join(", ")}`;
  }

  if (field === "author") return `author:: ${item.authors || ""}`;

  const value = field === "date" ? item.date : item.fields[field];
  return `${formatFieldLabel(field)}:: ${formatFieldValue(value)}`;
}

async function appendAttachmentsBlocks(
  pageName: string,
  pdfLinks: NonNullable<CitationResult["pdfLinks"]>,
): Promise<void> {
  if (!pdfLinks.length) return;

  const parentBlock = await logseq.Editor.appendBlockInPage(pageName, "[[Attachments]]");
  if (!parentBlock?.uuid) return;

  for (const pdf of pdfLinks) {
    await logseq.Editor.insertBlock(parentBlock.uuid, `[${escapeMarkdownLinkText(pdf.title)}](${pdf.url})`);
  }
}

function escapeMarkdownLinkText(value: string): string {
  return value.replace(/[[\]\\]/g, "\\$&");
}

function formatFieldLabel(field: string): string {
  if (field === "links") return "Link";
  return field;
}

function formatFieldValue(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) {
    return value
      .map((entry) => {
        if (typeof entry === "string") return entry;
        if (entry && typeof entry === "object") return formatObjectValue(entry as Record<string, unknown>);
        return String(entry);
      })
      .filter(Boolean)
      .join(", ");
  }
  if (typeof value === "object") return formatObjectValue(value as Record<string, unknown>);
  return String(value);
}

function formatObjectValue(value: Record<string, unknown>): string {
  if (typeof value.name === "string") return value.name;
  const firstName = typeof value.firstName === "string" ? value.firstName : "";
  const lastName = typeof value.lastName === "string" ? value.lastName : "";
  const fullName = [firstName, lastName].filter(Boolean).join(" ");
  if (fullName) return fullName;

  return Object.entries(value)
    .map(([key, entryValue]) => `${key}: ${formatFieldValue(entryValue)}`)
    .join(", ");
}
