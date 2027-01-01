"use client";

import { useState, useSyncExternalStore } from "react";
import { postChat, type ChatMessage, type DraftState } from "@/lib/chat";
import {
  applyChanges,
  fileName,
  missingLabels,
  todayIso,
  type DraftDocument,
} from "@/lib/documents";
import ChatPanel from "./ChatPanel";
import DocumentPreview from "./DocumentPreview";

const subscribeNever = () => () => {};

const GREETING = "Hello! What kind of agreement do you need to draft?";

// Browsers suggest the page title as the file name when saving as PDF.
function printAs(name: string) {
  const pageTitle = document.title;
  document.title = name;
  window.addEventListener(
    "afterprint",
    () => {
      document.title = pageTitle;
    },
    { once: true },
  );
  window.print();
}

export default function DocumentCreator({
  documents,
}: {
  documents: DraftDocument[];
}) {
  const [draft, setDraft] = useState<DraftState>({
    document: null,
    values: {},
    skipped: [],
  });
  // Only the browser knows the user's date, so the prerendered page has none.
  const today = useSyncExternalStore(subscribeNever, todayIso, () => "");
  const chosen = documents.find((item) => item.id === draft.document);
  const missing = chosen ? missingLabels(chosen, draft.values, today) : [];

  async function send(messages: ChatMessage[]) {
    const result = await postChat(messages, draft, todayIso());
    setDraft((previous) => ({
      document: result.document,
      values: applyChanges(previous.values, result.updates),
      skipped: result.skipped,
    }));
    return result.reply;
  }

  return (
    <main>
      <section className="panel">
        <h1>Legal Document Creator</h1>
        <p>Chat with the AI, check the preview, then download.</p>
        <p className="hint">Your messages are sent to an AI service.</p>
        <ChatPanel greeting={GREETING} send={send} />
        <div className="actions">
          {missing.length > 0 && (
            <p className="warning" role="status">
              Still blank: {missing.join(", ")}.
            </p>
          )}
          <button
            type="button"
            disabled={!chosen}
            onClick={() => printAs(fileName(chosen!, draft.values))}
          >
            Download PDF
          </button>
          <p className="hint">
            Choose “Save as PDF” as the destination in the print window.
          </p>
        </div>
      </section>
      {chosen ? (
        <DocumentPreview document={chosen} values={draft.values} today={today} />
      ) : (
        <article className="document">
          <h2>Your document will appear here</h2>
          <p>These Common Paper agreements can be drafted:</p>
          <ul className="catalog">
            {documents.map((item) => (
              <li key={item.id}>{item.title}</li>
            ))}
          </ul>
        </article>
      )}
    </main>
  );
}
