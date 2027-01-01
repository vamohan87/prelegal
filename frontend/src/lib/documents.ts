// The shape of the definitions in ../documents/*.json, and what the page does
// with them. Values are one flat map shared by all documents, so that matching
// blanks carry over when the user changes document.

export type Field = {
  key: string;
  label: string;
  type: "text" | "date" | "years" | "choice";
  /** Highlighted words in the Standard Terms that this field answers. */
  terms?: string[];
  /** Cover page heading. Fields in one section share it. */
  section?: string;
  hint?: string;
  placeholder?: string;
  /** "$today" means the user's date. */
  default?: string;
  /** The choice field whose option text this value appears in. */
  within?: string;
  /** Setting this field also picks an option of a choice field. */
  selects?: Record<string, string>;
  options?: { value: string; text: string }[];
  emptyText?: string;
  optional?: boolean;
};

export type Run = { text: string; href?: string; bold?: boolean };

export type Definition = {
  id: string;
  title: string;
  shortTitle?: string;
  template: string;
  version?: string;
  sourceUrl?: string;
  /** Where the terms come from, for those that state no address of their own. */
  attributionUrl?: string;
  /** The terms ask for an Order Form, which the cover page then serves as. */
  orderForm?: boolean;
  roles: [string, string];
  /** The cover page's opening and closing words, if Common Paper gives them. */
  intro?: Run[][];
  closing?: string;
  fields: Field[];
};

/** A definition with its Standard Terms rendered to HTML. */
export type DraftDocument = Definition & { termsHtml: string };

export type Values = Record<string, string>;

export type Change = { field: string; value: string };

export const PARTY_FIELDS = [
  { part: "name", row: "Print Name", label: "signer name" },
  { part: "title", row: "Title", label: "signer title" },
  { part: "company", row: "Company", label: "company" },
  { part: "address", row: "Notice Address", label: "notice address" },
] as const;

/** "2027-01-02" -> "January 2, 2027". Returns "" for an empty or partial date. */
export function formatDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return "";
  const [, year, month, day] = match.map(Number);
  // A half-typed year such as 0027 would otherwise be read as 1927.
  if (year < 1000) return "";
  // Built and formatted in UTC so the day never shifts with the time zone.
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", {
    dateStyle: "long",
    timeZone: "UTC",
  });
}

/** Today's date in the user's own time zone, as YYYY-MM-DD. */
export function todayIso(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "1" -> "1 year", "3" -> "3 years". Returns "" unless a positive whole number. */
export function formatYears(years: string): string {
  const trimmed = years.trim();
  if (!/^[1-9]\d*$/.test(trimmed)) return "";
  return trimmed === "1" ? "1 year" : `${trimmed} years`;
}

/** The field's value, or else its default. An emptied field stays empty. */
export function valueOf(field: Field, values: Values, today: string): string {
  const value = values[field.key];
  if (value !== undefined) return value;
  return field.default === "$today" ? today : (field.default ?? "");
}

/** A value as the document shows it, or "" if it is blank. */
export function displayValue(field: Field, values: Values, today: string): string {
  const value = valueOf(field, values, today).trim();
  if (field.type === "years") return formatYears(value);
  // A date may also be "Not applicable".
  if (field.type === "date") return formatDate(value) || (value === "Not applicable" ? value : "");
  return value;
}

/** Labels of the blanks that would be left in the document. */
export function missingLabels(
  definition: Definition,
  values: Values,
  today: string,
): string[] {
  const fields = definition.fields.filter((field) => {
    if (field.optional || displayValue(field, values, today)) return false;
    // A number of years is not needed if another option is chosen.
    return Object.entries(field.selects ?? {}).every(([key, option]) => {
      const choice = definition.fields.find((other) => other.key === key)!;
      return valueOf(choice, values, today) === option;
    });
  });
  const parties = definition.roles.flatMap((role, i) =>
    PARTY_FIELDS.filter(({ part }) => !values[`party${i + 1}.${part}`]?.trim()).map(
      ({ label }) => `${role} ${label}`,
    ),
  );
  return [...fields.map((field) => field.label), ...parties];
}

export function fileName(definition: Definition, values: Values): string {
  const companies = [values["party1.company"], values["party2.company"]]
    .map((company) => company?.trim())
    .filter(Boolean);
  return [definition.shortTitle ?? definition.title, ...companies].join(" - ");
}

export function applyChanges(values: Values, changes: Change[]): Values {
  return {
    ...values,
    ...Object.fromEntries(changes.map(({ field, value }) => [field, value])),
  };
}
