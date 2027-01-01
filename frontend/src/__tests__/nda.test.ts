import { describe, expect, test } from "vitest";
import {
  applyUpdates,
  defaultValues,
  documentFileName,
  formatDate,
  formatYears,
  missingFields,
  todayIso,
} from "@/lib/nda";

describe("formatting", () => {
  test("formats a date without shifting the day", () => {
    expect(formatDate("2027-01-02")).toBe("January 2, 2027");
    expect(formatDate("")).toBe("");
    expect(formatDate("0027-01-02")).toBe("");
  });

  test("uses the local calendar date for today", () => {
    expect(todayIso(new Date(2026, 11, 31, 23, 59))).toBe("2026-12-31");
  });

  test("accepts only positive whole numbers of years", () => {
    expect(formatYears("1")).toBe("1 year");
    expect(formatYears("3")).toBe("3 years");
    for (const bad of ["", "0", "-1", "1.5"]) expect(formatYears(bad)).toBe("");
  });
});

test("lists blank fields, ignoring years for options not chosen", () => {
  const missing = missingFields({
    ...defaultValues,
    mndaTerm: "until-terminated",
    mndaTermYears: "",
    confidentialityYears: "",
  });
  expect(missing).toContain("Governing law");
  expect(missing).toContain("Term of confidentiality");
  expect(missing).not.toContain("MNDA term");
});

test("names the file after the companies", () => {
  const party = { company: "", name: "", title: "", address: "" };
  expect(documentFileName(defaultValues)).toBe("Mutual NDA");
  expect(
    documentFileName({
      ...defaultValues,
      parties: [{ ...party, company: "Acme" }, { ...party, company: "Globex" }],
    }),
  ).toBe("Mutual NDA - Acme - Globex");
});

test("applies changes to one party field without losing the others", () => {
  const first = applyUpdates({}, { party1: { company: "Acme" } });
  const second = applyUpdates(first, {
    governingLaw: "Delaware",
    jurisdiction: null,
    party1: { name: "Jane", company: null },
    party2: { company: "Globex" },
  });

  expect(second.parties).toEqual([
    { company: "Acme", name: "Jane", title: "", address: "" },
    { company: "Globex", name: "", title: "", address: "" },
  ]);
  expect(second.governingLaw).toBe("Delaware");
  expect("jurisdiction" in second).toBe(false);
  expect(defaultValues.parties[0].company).toBe("");
});

test("leaves the date and parties unset unless they are changed", () => {
  const edits = applyUpdates({}, { effectiveDate: null, party1: null });

  expect(edits).toEqual({});
});

test("empties the fields named in clear", () => {
  const filled = applyUpdates(
    {},
    { governingLaw: "Delaware", party1: { company: "Acme", title: "CEO" } },
  );
  const edits = applyUpdates(filled, {
    clear: ["governingLaw", "effectiveDate", "party1.title"],
  });

  expect(edits.governingLaw).toBe("");
  expect(edits.effectiveDate).toBe("");
  expect(edits.parties![0]).toMatchObject({ company: "Acme", title: "" });
});

test("prefers a new value over clearing the field", () => {
  const edits = applyUpdates(
    {},
    {
      governingLaw: "Texas",
      party2: { name: "Sam" },
      clear: ["governingLaw", "party2.name"],
    },
  );

  expect(edits.governingLaw).toBe("Texas");
  expect(edits.parties![1].name).toBe("Sam");
});
