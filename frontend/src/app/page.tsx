import { readFileSync } from "node:fs";
import path from "node:path";
import { marked } from "marked";
import NdaCreator from "@/components/NdaCreator";

// Read at build time so that templates/ stays the only copy of the legal text.
const standardTermsHtml = marked.parse(
  readFileSync(
    path.join(process.cwd(), "..", "templates", "Mutual-NDA.md"),
    "utf8",
  ),
  { async: false },
);

export default function Page() {
  return <NdaCreator standardTermsHtml={standardTermsHtml} />;
}
