import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import {
  applyChanges,
  displayValue,
  fileName,
  formatDate,
  formatYears,
  missingLabels,
  PARTY_FIELDS,
  todayIso,
} from "@/lib/documents";
import { loadDocuments } from "@/lib/templates";
import { renderTerms } from "@/lib/terms";

const documents = loadDocuments();
const byId = (id: string) => documents.find((item) => item.id === id)!;
const nda = byId("mutual-nda");
const field = (key: string) => nda.fields.find((item) => item.key === key)!;
const template = (name: string) => readFileSync(`../templates/${name}`, "utf8");

test("offers every document in the catalog", () => {
  const catalog: { filename: string }[] = JSON.parse(
    readFileSync("../catalog.json", "utf8"),
  );
  const expected = catalog
    .map((entry) => entry.filename)
    .filter((name) => name !== "Mutual-NDA-coverpage.md");
  expect(documents.map((item) => item.template).sort()).toEqual(expected.sort());
});

test.each(documents)(
  "$title asks for every highlighted blank in its terms",
  (item) => {
    const known = new Set([
      ...item.roles,
      "Notice Address",
      ...item.fields.flatMap((f) => f.terms ?? []),
    ]);
    const spans = template(item.template).matchAll(
      /<span class="\w+_link"[^>]*>([^<]*)<\/span>/g,
    );
    const unknown = [...spans]
      .map(([, text]) => text.replace(/['’]s$/, ""))
      // The NDA's parties are not named by role in its terms.
      .filter((text) => !known.has(text));
    expect([...new Set(unknown)]).toEqual([]);
  },
);

test.each(documents)("$title renders its sub-items as lists", (item) => {
  const lettered = template(item.template).match(/^ {4,}([a-z]|[ivx]+)\. /gm);
  expect(item.termsHtml).not.toContain("<pre>");
  expect(item.termsHtml.match(/class="marker"/g)?.length ?? 0).toBe(
    lettered?.length ?? 0,
  );
  expect(item.termsHtml).not.toMatch(/\n\s*[a-z]\. /);
});

test.each(documents)("$title links to where its terms come from", (item) => {
  expect(item.attributionUrl ?? item.sourceUrl).toMatch(/^https:\/\//);
});

test("names the signature details as the server does", () => {
  const server = readFileSync("../backend/app/documents.py", "utf8");
  const parts = [...server.matchAll(/^    "(\w+)": \("([^"]+)",/gm)].map(
    ([, part, label]) => `${part}: ${label}`,
  );
  expect(parts.sort()).toEqual(
    PARTY_FIELDS.map(({ part, label }) => `${part}: ${label}`).sort(),
  );
});

test("keeps each sub-item's own letter", () => {
  const html = renderTerms("1. Top\n    1. Item\n        b. Second\n");
  expect(html).toContain('<li><span class="marker">b.</span> Second</li>');
});

test("the NDA's cover page words match the Common Paper cover page", () => {
  const coverpage = template("Mutual-NDA-coverpage.md").replace(
    /\[|\]\([^)]*\)|\]|\*\*/g,
    "",
  );
  const intro = nda.intro![0].map((run) => run.text).join("");
  expect(coverpage).toContain(intro);
  expect(coverpage).toContain(nda.closing!);
  expect(coverpage).toContain(field("purpose").default!);
});

test("formats a date", () => {
  expect(formatDate("2027-01-02")).toBe("January 2, 2027");
  expect(formatDate("2027-1-2")).toBe("");
  expect(formatDate("0027-01-02")).toBe("");
  expect(todayIso(new Date(2027, 0, 5))).toBe("2027-01-05");
});

test("formats a number of years", () => {
  expect(formatYears("1")).toBe("1 year");
  expect(formatYears("3")).toBe("3 years");
  expect(formatYears("0")).toBe("");
});

test("shows a default until the field is changed or emptied", () => {
  const show = (values: Record<string, string>) =>
    displayValue(field("effectiveDate"), values, "2027-01-01");
  expect(show({})).toBe("January 1, 2027");
  expect(show({ effectiveDate: "2027-03-01" })).toBe("March 1, 2027");
  expect(show({ effectiveDate: "" })).toBe("");
  expect(show({ effectiveDate: "Not applicable" })).toBe("Not applicable");
});

test("lists the blanks, leaving out those that no longer matter", () => {
  const blank = missingLabels(nda, {}, "2027-01-01");
  expect(blank).toContain("Governing Law");
  expect(blank).toContain("Party 1 company");
  expect(blank).not.toContain("MNDA modifications");
  expect(
    missingLabels(nda, { mndaTermYears: "" }, "2027-01-01"),
  ).toContain("MNDA term in years");
  expect(
    missingLabels(
      nda,
      { mndaTerm: "until-terminated", mndaTermYears: "" },
      "2027-01-01",
    ),
  ).not.toContain("MNDA term in years");
});

test("names the file after the document and the companies", () => {
  expect(fileName(nda, {})).toBe("Mutual NDA");
  expect(
    fileName(byId("pilot"), { "party1.company": "Acme", "party2.company": " " }),
  ).toBe("Pilot Agreement - Acme");
});

test("applies changes, including emptying a field", () => {
  expect(
    applyChanges({ fees: "1", program: "x" }, [{ field: "fees", value: "" }]),
  ).toEqual({ fees: "", program: "x" });
});
