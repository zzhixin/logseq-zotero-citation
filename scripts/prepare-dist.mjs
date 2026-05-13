import { copyFile, readFile, writeFile } from "node:fs/promises";

const pkg = JSON.parse(await readFile("package.json", "utf8"));

const distPkg = {
  name: pkg.name,
  version: pkg.version,
  description: pkg.description,
  main: "index.html",
  author: pkg.author,
  license: pkg.license,
  logseq: {
    ...pkg.logseq,
    main: "index.html",
    icon: "./icon.svg",
  },
};

await writeFile("dist/package.json", `${JSON.stringify(distPkg, null, 2)}\n`);
await copyFile("icon.svg", "dist/icon.svg");
