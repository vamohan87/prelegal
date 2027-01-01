"use client";

import { useState, useSyncExternalStore } from "react";
import { postChat, type ChatMessage } from "@/lib/chat";
import {
  applyUpdates,
  defaultValues,
  documentFileName,
  missingFields,
  todayIso,
  type NdaUpdates,
  type NdaValues,
} from "@/lib/nda";
import ChatPanel from "./ChatPanel";
import NdaDocument from "./NdaDocument";

const subscribeNever = () => () => {};

const GREETING =
  "Hello! I can help you draft a Mutual NDA. Who are the two parties, and what is the agreement for?";

// Browsers suggest the page title as the file name when saving as PDF.
function printAs(fileName: string) {
  const pageTitle = document.title;
  document.title = fileName;
  window.addEventListener(
    "afterprint",
    () => {
      document.title = pageTitle;
    },
    { once: true },
  );
  window.print();
}

export default function NdaCreator({
  standardTermsHtml,
}: {
  standardTermsHtml: string;
}) {
  const [edits, setEdits] = useState<Partial<NdaValues>>({});
  // Only the browser knows the user's date, so the prerendered page has none.
  const today = useSyncExternalStore(subscribeNever, todayIso, () => "");
  const values: NdaValues = {
    ...defaultValues,
    effectiveDate: today,
    ...edits,
  };
  const missing = missingFields(values);

  async function send(messages: ChatMessage[]) {
    const { reply, updates } = await postChat<NdaUpdates>(
      messages,
      values,
      todayIso(),
    );
    setEdits((previous) => applyUpdates(previous, updates));
    return reply;
  }

  return (
    <main>
      <section className="panel">
        <h1>Mutual NDA Creator</h1>
        <p>Chat with the AI, check the preview, then download.</p>
        <p className="hint">Your messages are sent to an AI service.</p>
        <ChatPanel greeting={GREETING} send={send} />
        <div className="actions">
          {missing.length > 0 && (
            <p className="warning" role="status">
              Still blank: {missing.join(", ")}.
            </p>
          )}
          <button type="button" onClick={() => printAs(documentFileName(values))}>
            Download PDF
          </button>
          <p className="hint">
            Choose “Save as PDF” as the destination in the print window.
          </p>
        </div>
      </section>
      <NdaDocument values={values} standardTermsHtml={standardTermsHtml} />
    </main>
  );
}
