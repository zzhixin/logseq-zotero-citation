# Logseq Zotero Citation

Local Zotero citation search for Logseq Markdown graphs.

## Usage

1. Start Zotero.
2. In Zotero, enable the local HTTP API on port `23119`.
3. Run `npm install`.
4. Run `npm run build`.
5. In Logseq, load either this project folder or the generated `dist` folder as an unpacked plugin.
6. Type `/create item page`, `/cite item page`, or `/cite item` in the editor, search a Zotero item, then press Enter.

`/create item page` and `/cite item page` insert:

```md
[[@citationKey]]
```

They create a page named `@citationKey` on first import.

`/cite item` inserts a direct Zotero item link:

```md
[@citationKey](zotero://select/library/items/itemKey)
```

You can also manually type a page reference such as `[[@citationKey]]`. If the citation key exactly matches a Zotero item and the citation page does not already exist, the plugin creates the page from the same template used by `/create item page`.

The citation page contains:

- `title`
- `author`
- `date`
- `Link:: [zotero](...), [pdf](...)`
- a `[[Attachments]]` block with one child block per PDF attachment

## Settings

- `Zotero Local API`: defaults to `http://127.0.0.1:23119`
- `Zotero Data Directory`: local Zotero data directory path
- `Zotero Library Type`: `personal` or `group`
- `Zotero Group ID`: used when the library type is `group`
- `Advanced API library path`: legacy override, defaults to `/api/users/0`
- `Maximum Search Results`: defaults to `12`
- `Create Citation Page`: enabled by default
- `Citation Page Fields`: checkbox list generated from Zotero fields and creator types, plus the generated `links` field
- `Citation Page Field Order`: one field per line, or comma-separated
- `Primary PDF Exclude Terms`: case-insensitive terms used to skip supplemental PDFs when choosing the main `[pdf]` link

For group libraries, set `Zotero Library Type` to `group` and fill `Zotero Group ID`.

If the plugin says `Zotero Local API is disabled`, Zotero is running but its local API is off. Enable local API access in Zotero settings, then reload or retry the command.
