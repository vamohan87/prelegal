export type Party = {
  company: string;
  name: string;
  title: string;
  address: string;
};

export type NdaValues = {
  purpose: string;
  effectiveDate: string; // YYYY-MM-DD, as given by <input type="date">
  mndaTerm: "expires" | "until-terminated";
  mndaTermYears: string;
  confidentialityTerm: "years" | "perpetuity";
  confidentialityYears: string;
  governingLaw: string;
  jurisdiction: string;
  modifications: string;
  parties: [Party, Party];
};

const emptyParty: Party = { company: "", name: "", title: "", address: "" };

export const defaultValues: NdaValues = {
  purpose:
    "Evaluating whether to enter into a business relationship with the other party.",
  effectiveDate: "",
  mndaTerm: "expires",
  mndaTermYears: "1",
  confidentialityTerm: "years",
  confidentialityYears: "1",
  governingLaw: "",
  jurisdiction: "",
  modifications: "",
  parties: [emptyParty, emptyParty],
};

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

/** Labels of the fields that would be left blank in the document. */
export function missingFields(values: NdaValues): string[] {
  const checks: [string, string][] = [
    ["Purpose", values.purpose],
    ["Effective date", formatDate(values.effectiveDate)],
    [
      "MNDA term",
      values.mndaTerm === "expires"
        ? formatYears(values.mndaTermYears)
        : "until terminated",
    ],
    [
      "Term of confidentiality",
      values.confidentialityTerm === "years"
        ? formatYears(values.confidentialityYears)
        : "in perpetuity",
    ],
    ["Governing law", values.governingLaw],
    ["Jurisdiction", values.jurisdiction],
    ...values.parties.flatMap((party, i): [string, string][] => [
      [`Party ${i + 1} company`, party.company],
      [`Party ${i + 1} name`, party.name],
      [`Party ${i + 1} title`, party.title],
      [`Party ${i + 1} notice address`, party.address],
    ]),
  ];
  return checks.filter(([, value]) => !value.trim()).map(([label]) => label);
}

export function documentFileName({ parties }: NdaValues): string {
  const companies = parties.map((p) => p.company.trim()).filter(Boolean);
  return ["Mutual NDA", ...companies].join(" - ");
}

type Nullable<T> = { [K in keyof T]?: T[K] | null };

type ClearableField =
  | "purpose"
  | "effectiveDate"
  | "governingLaw"
  | "jurisdiction"
  | "modifications"
  | `party1.${keyof Party}`
  | `party2.${keyof Party}`;

/**
 * Changes returned by the AI chat. A missing or null field is left as it is;
 * the fields named in clear are emptied.
 */
export type NdaUpdates = Nullable<Omit<NdaValues, "parties">> & {
  party1?: Nullable<Party> | null;
  party2?: Nullable<Party> | null;
  clear?: ClearableField[];
};

function withoutNulls<T extends object>(changes: Nullable<T>): Partial<T> {
  return Object.fromEntries(
    Object.entries(changes).filter(([, value]) => value != null),
  ) as Partial<T>;
}

/** Adds the AI's changes to the user's edits, one party field at a time. */
export function applyUpdates(
  edits: Partial<NdaValues>,
  { party1, party2, clear = [], ...fields }: NdaUpdates,
): Partial<NdaValues> {
  // A new value for a field wins over clearing it.
  const first: Partial<Party> = {};
  const second: Partial<Party> = {};
  const emptied: Record<string, string> = {};
  for (const path of clear) {
    const [field, partyField] = path.split(".");
    if (!partyField) emptied[field] = "";
    else (field === "party1" ? first : second)[partyField as keyof Party] = "";
  }
  Object.assign(first, withoutNulls<Party>(party1 ?? {}));
  Object.assign(second, withoutNulls<Party>(party2 ?? {}));

  const next: Partial<NdaValues> = {
    ...edits,
    ...emptied,
    ...withoutNulls<Omit<NdaValues, "parties">>(fields),
  };
  if (Object.keys(first).length || Object.keys(second).length) {
    const parties = edits.parties ?? defaultValues.parties;
    next.parties = [
      { ...parties[0], ...first },
      { ...parties[1], ...second },
    ];
  }
  return next;
}
