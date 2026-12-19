// Dump positioned text lines of a PDF as JSON: node pdf_items.mjs in.pdf out.json
import fs from "node:fs";
import { pdfItemsOf } from "./pdf_items_lib.mjs";

const [inp, out] = process.argv.slice(2);
fs.writeFileSync(out, JSON.stringify(await pdfItemsOf(inp)));
