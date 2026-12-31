import { describe, expect, test } from "vitest";
import {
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
