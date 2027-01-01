import { Fragment } from "react";
import {
  displayValue,
  PARTY_FIELDS,
  valueOf,
  type DraftDocument,
  type Field,
  type Values,
} from "@/lib/documents";

/** A filled-in value, or a visible placeholder while it is still blank. */
function Value({ value, placeholder }: { value: string; placeholder: string }) {
  return value.trim() ? (
    <span className="value">{value.trim()}</span>
  ) : (
    <span className="blank">[{placeholder}]</span>
  );
}

const LICENCE = "https://creativecommons.org/licenses/by/4.0/";

type Props = { document: DraftDocument; values: Values; today: string };

/** The cover page listing the values, then the Standard Terms. */
export default function DocumentPreview({ document, values, today }: Props) {
  const { title, version, sourceUrl, roles, intro, closing, fields } = document;
  const source = document.attributionUrl ?? sourceUrl;

  const value = (field: Field) => (
    <Value
      value={displayValue(field, values, today)}
      placeholder={field.placeholder ?? field.label}
    />
  );

  /** A choice's options, each with the values its wording refers to. */
  const options = (choice: Field) =>
    choice.options!.map((option) => {
      const checked = valueOf(choice, values, today) === option.value;
      return (
        <p className="option" key={option.value}>
          <span role="img" aria-label={checked ? "Selected" : "Not selected"}>
            {checked ? "☒" : "☐"}
          </span>
          <span>
            {option.text.split(/\{(\w+)\}/).map((part, i) => {
              if (i % 2 === 0) return part;
              return <Fragment key={i}>{value(fields.find((f) => f.key === part)!)}</Fragment>;
            })}
          </span>
        </p>
      );
    });

  const sections = new Map<string, Field[]>();
  for (const field of fields.filter((f) => !f.within)) {
    const heading = field.section ?? field.label;
    sections.set(heading, [...(sections.get(heading) ?? []), field]);
  }

  return (
    <article className="document">
      <p className="disclaimer">
        <strong>Draft only.</strong> This document was prepared with AI and is
        not legal advice. Have it reviewed by a qualified lawyer before you sign
        or rely on it.
      </p>

      <h1>{title}</h1>

      <h2>Using this {title}</h2>
      {intro ? (
        intro.map((paragraph, i) => (
          <p key={i}>
            {paragraph.map(({ text, href, bold }, j) =>
              href ? (
                <a key={j} href={href}>
                  {text}
                </a>
              ) : bold ? (
                <strong key={j}>{text}</strong>
              ) : (
                text
              ),
            )}
          </p>
        ))
      ) : (
        <p>
          This agreement consists of: (1) this Cover Page (“
          <strong>Cover Page</strong>”)
          {document.orderForm && ", which is the Order Form"} and (2) the Common Paper {title}{" "}
          Standard Terms{version && ` Version ${version}`} (“
          <strong>Standard Terms</strong>”), set out below
          {sourceUrl && (
            <>
              {" "}
              and posted at <a href={sourceUrl}>{sourceUrl}</a>
            </>
          )}
          . The Cover Page controls over conflicts with the Standard Terms.
        </p>
      )}

      {[...sections].map(([heading, group]) => (
        <Fragment key={heading}>
          <h3>{heading}</h3>
          {group[0].hint && <p className="hint">{group[0].hint}</p>}
          {group.map((field) => {
            if (field.type === "choice") {
              return <Fragment key={field.key}>{options(field)}</Fragment>;
            }
            return (
              <p key={field.key} className="multiline">
                {group.length > 1 && `${field.label}: `}
                {field.emptyText && !displayValue(field, values, today)
                  ? field.emptyText
                  : value(field)}
              </p>
            );
          })}
        </Fragment>
      ))}

      <p>
        {closing ??
          "By signing this Cover Page, each party agrees to enter into this agreement."}
      </p>

      <table>
        <thead>
          <tr>
            <td />
            {roles.map((role) => (
              <th key={role} scope="col">
                {role.toUpperCase()}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[{ row: "Signature" }, ...PARTY_FIELDS, { row: "Date" }].map((line) => (
            <tr key={line.row}>
              <th scope="row">{line.row}</th>
              {roles.map((role, i) => (
                <td key={role} className="multiline">
                  {"part" in line && (
                    <Value
                      value={values[`party${i + 1}.${line.part}`] ?? ""}
                      placeholder={line.row}
                    />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <p className="attribution">
        Common Paper {source ? <a href={source}>{title}</a> : title}
        {version && ` (Version ${version})`} free to use under{" "}
        <a href={LICENCE}>CC BY 4.0</a>.
        {!intro && " Cover page generated by Prelegal."}
      </p>

      <section
        className="standard-terms"
        // Built from a file in this repo. Never put user input in here.
        dangerouslySetInnerHTML={{ __html: document.termsHtml }}
      />
    </article>
  );
}
