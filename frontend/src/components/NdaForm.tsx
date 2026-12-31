import type { NdaValues, Party } from "@/lib/nda";

type Props = {
  values: NdaValues;
  onChange: (changes: Partial<NdaValues>) => void;
};

const partyFields: { key: keyof Party; label: string }[] = [
  { key: "company", label: "Company" },
  { key: "name", label: "Signer name" },
  { key: "title", label: "Signer title" },
  { key: "address", label: "Notice address (email or postal)" },
];

export default function NdaForm({ values, onChange }: Props) {
  function changeParty(index: number, changes: Partial<Party>) {
    const parties: NdaValues["parties"] = [...values.parties];
    parties[index] = { ...parties[index], ...changes };
    onChange({ parties });
  }

  return (
    <form onSubmit={(e) => e.preventDefault()}>
      <label>
        Purpose
        <textarea
          rows={3}
          value={values.purpose}
          onChange={(e) => onChange({ purpose: e.target.value })}
        />
      </label>

      <label>
        Effective date
        <input
          type="date"
          value={values.effectiveDate}
          onChange={(e) => onChange({ effectiveDate: e.target.value })}
        />
      </label>

      <fieldset>
        <legend>MNDA term</legend>
        <label className="choice">
          <input
            type="radio"
            name="mndaTerm"
            checked={values.mndaTerm === "expires"}
            onChange={() => onChange({ mndaTerm: "expires" })}
          />
          Expires after a set period
        </label>
        {values.mndaTerm === "expires" && (
          <label>
            MNDA term in years
            <input
              type="number"
              min={1}
              step={1}
              value={values.mndaTermYears}
              onChange={(e) => onChange({ mndaTermYears: e.target.value })}
            />
          </label>
        )}
        <label className="choice">
          <input
            type="radio"
            name="mndaTerm"
            checked={values.mndaTerm === "until-terminated"}
            onChange={() => onChange({ mndaTerm: "until-terminated" })}
          />
          Continues until terminated
        </label>
      </fieldset>

      <fieldset>
        <legend>Term of confidentiality</legend>
        <label className="choice">
          <input
            type="radio"
            name="confidentialityTerm"
            checked={values.confidentialityTerm === "years"}
            onChange={() => onChange({ confidentialityTerm: "years" })}
          />
          For a set period
        </label>
        {values.confidentialityTerm === "years" && (
          <label>
            Confidentiality period in years
            <input
              type="number"
              min={1}
              step={1}
              value={values.confidentialityYears}
              onChange={(e) =>
                onChange({ confidentialityYears: e.target.value })
              }
            />
          </label>
        )}
        <label className="choice">
          <input
            type="radio"
            name="confidentialityTerm"
            checked={values.confidentialityTerm === "perpetuity"}
            onChange={() => onChange({ confidentialityTerm: "perpetuity" })}
          />
          In perpetuity
        </label>
      </fieldset>

      <label>
        Governing law (state)
        <input
          placeholder="Delaware"
          value={values.governingLaw}
          onChange={(e) => onChange({ governingLaw: e.target.value })}
        />
      </label>

      <label>
        Jurisdiction
        <input
          placeholder="courts located in New Castle, DE"
          value={values.jurisdiction}
          onChange={(e) => onChange({ jurisdiction: e.target.value })}
        />
      </label>

      <label>
        Modifications (optional)
        <textarea
          rows={3}
          value={values.modifications}
          onChange={(e) => onChange({ modifications: e.target.value })}
        />
      </label>

      {values.parties.map((party, index) => (
        <fieldset key={index}>
          <legend>Party {index + 1}</legend>
          {partyFields.map(({ key, label }) => (
            <label key={key}>
              {label}
              {key === "address" ? (
                <textarea
                  rows={2}
                  value={party[key]}
                  onChange={(e) =>
                    changeParty(index, { [key]: e.target.value })
                  }
                />
              ) : (
                <input
                  value={party[key]}
                  onChange={(e) =>
                    changeParty(index, { [key]: e.target.value })
                  }
                />
              )}
            </label>
          ))}
        </fieldset>
      ))}
    </form>
  );
}
