// Bundle PDF.js support data locally; rendering never needs a CDN.
import { cp, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const source = dirname(
  fileURLToPath(import.meta.resolve("pdfjs-dist/package.json")),
);
for (const folder of ["cmaps", "standard_fonts", "wasm"]) {
  const destination = resolve("public/assets/pdfjs", folder);
  await mkdir(destination, { recursive: true });
  await cp(resolve(source, folder), destination, { recursive: true });
}
