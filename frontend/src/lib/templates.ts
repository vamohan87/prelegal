// Runs at build time only, so that templates/ and documents/ stay the only
// copies of the legal text and the field definitions.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Definition, DraftDocument } from "./documents";
import { renderTerms } from "./terms";

const root = path.join(process.cwd(), "..");
const read = (...parts: string[]) => readFileSync(path.join(root, ...parts), "utf8");

export function loadDocuments(): DraftDocument[] {
  return readdirSync(path.join(root, "documents"))
    .filter((name) => name.endsWith(".json"))
    .map((name) => JSON.parse(read("documents", name)) as Definition)
    .sort((a, b) => a.title.localeCompare(b.title))
    .map((definition) => ({
      ...definition,
      termsHtml: renderTerms(read("templates", definition.template)),
    }));
}
