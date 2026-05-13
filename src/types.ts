export type ZoteroCreator = {
  firstName?: string;
  lastName?: string;
  name?: string;
  creatorType?: string;
};

export type ZoteroItemData = {
  key: string;
  title?: string;
  date?: string;
  year?: string;
  itemType?: string;
  creators?: ZoteroCreator[];
  citationKey?: string;
  extra?: string;
  relations?: Record<string, string | string[]>;
  parentItem?: string;
  linkMode?: string;
  filename?: string;
  [key: string]: unknown;
};

export type ZoteroItem = {
  key: string;
  version?: number;
  library?: {
    id?: number;
    type?: string;
    name?: string;
  };
  links?: Record<string, { href?: string; type?: string }>;
  data: ZoteroItemData;
};

export type CitationResult = {
  zoteroKey: string;
  citationKey: string;
  title: string;
  authors: string;
  date: string;
  zoteroLink: string;
  pdfLinks?: PdfLink[];
  fields: Record<string, unknown>;
};

export type PdfLink = {
  title: string;
  url: string;
  searchableText: string;
};

export type NoteField = string;

export type PluginSettings = {
  zoteroBaseUrl: string;
  zoteroDataDir: string;
  zoteroLibrary: "personal" | "group";
  zoteroGroupId: string;
  libraryPath: string;
  maxResults: number;
  autoCreatePage: boolean;
  noteFields: NoteField[];
  noteFieldOrder: string;
  primaryPdfExcludeTerms: string;
};
