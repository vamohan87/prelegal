import { formatDate, formatYears, type NdaValues } from "@/lib/nda";

/** A filled-in value, or a visible placeholder while it is still blank. */
function Value({ value, placeholder }: { value: string; placeholder: string }) {
  return value.trim() ? (
    <span className="value">{value.trim()}</span>
  ) : (
    <span className="blank">[{placeholder}]</span>
  );
}

function Option({
  checked,
  children,
}: {
  checked: boolean;
  children: React.ReactNode;
}) {
  return (
    <p className="option">
      <span role="img" aria-label={checked ? "Selected" : "Not selected"}>
        {checked ? "☒" : "☐"}
      </span>
      <span>{children}</span>
    </p>
  );
}

type Props = {
  values: NdaValues;
  /** Standard Terms rendered to HTML from the trusted template in this repo. */
  standardTermsHtml: string;
};

// The cover page wording mirrors templates/Mutual-NDA-coverpage.md.
export default function NdaDocument({ values, standardTermsHtml }: Props) {
  const signatureRows = [
    { label: "Signature" },
    { label: "Print Name", key: "name" },
    { label: "Title", key: "title" },
    { label: "Company", key: "company" },
    { label: "Notice Address", key: "address" },
    { label: "Date" },
  ] as const;

  return (
    <article className="document">
      <h1>Mutual Non-Disclosure Agreement</h1>

      <h2>Using this Mutual Non-Disclosure Agreement</h2>
      <p>
        This Mutual Non-Disclosure Agreement (the “MNDA”) consists of: (1) this
        Cover Page (“<strong>Cover Page</strong>”) and (2) the Common Paper
        Mutual NDA Standard Terms Version 1.1 (“<strong>Standard Terms</strong>
        ”) identical to those posted at{" "}
        <a href="https://commonpaper.com/standards/mutual-nda/1.1">
          commonpaper.com/standards/mutual-nda/1.1
        </a>
        . Any modifications of the Standard Terms should be made on the Cover
        Page, which will control over conflicts with the Standard Terms.
      </p>

      <h3>Purpose</h3>
      <p className="hint">How Confidential Information may be used</p>
      <p className="multiline">
        <Value value={values.purpose} placeholder="Purpose" />
      </p>

      <h3>Effective Date</h3>
      <p>
        <Value
          value={formatDate(values.effectiveDate)}
          placeholder="Effective date"
        />
      </p>

      <h3>MNDA Term</h3>
      <p className="hint">The length of this MNDA</p>
      <Option checked={values.mndaTerm === "expires"}>
        Expires{" "}
        <Value
          value={formatYears(values.mndaTermYears)}
          placeholder="number of years"
        />{" "}
        from Effective Date.
      </Option>
      <Option checked={values.mndaTerm === "until-terminated"}>
        Continues until terminated in accordance with the terms of the MNDA.
      </Option>

      <h3>Term of Confidentiality</h3>
      <p className="hint">How long Confidential Information is protected</p>
      <Option checked={values.confidentialityTerm === "years"}>
        <Value
          value={formatYears(values.confidentialityYears)}
          placeholder="number of years"
        />{" "}
        from Effective Date, but in the case of trade secrets until Confidential
        Information is no longer considered a trade secret under applicable
        laws.
      </Option>
      <Option checked={values.confidentialityTerm === "perpetuity"}>
        In perpetuity.
      </Option>

      <h3>Governing Law &amp; Jurisdiction</h3>
      <p>
        Governing Law:{" "}
        <Value value={values.governingLaw} placeholder="Fill in state" />
      </p>
      <p>
        Jurisdiction:{" "}
        <Value
          value={values.jurisdiction}
          placeholder="Fill in city or county and state"
        />
      </p>

      <h3>MNDA Modifications</h3>
      <p className="multiline">{values.modifications.trim() || "None."}</p>

      <p>
        By signing this Cover Page, each party agrees to enter into this MNDA as
        of the Effective Date.
      </p>

      <table>
        <thead>
          <tr>
            <td />
            <th scope="col">PARTY 1</th>
            <th scope="col">PARTY 2</th>
          </tr>
        </thead>
        <tbody>
          {signatureRows.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              {values.parties.map((party, i) => (
                <td key={i} className="multiline">
                  {"key" in row && (
                    <Value value={party[row.key]} placeholder={row.label} />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <p className="attribution">
        Common Paper Mutual Non-Disclosure Agreement (Version 1.1) free to use
        under{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.
      </p>

      <section
        className="standard-terms"
        dangerouslySetInnerHTML={{ __html: standardTermsHtml }}
      />
    </article>
  );
}
