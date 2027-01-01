"use client";

import { useState, useSyncExternalStore } from "react";
import { signedOut, type SavedDraft } from "@/lib/api";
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

type Props = {
  documents: DraftDocument[];
  /** A saved document being reopened. */
  saved?: SavedDraft;
  /** Told the id under which each turn was saved. */
  onSaved?: (draftId: string) => void;
  onSignedOut?: () => void;
};

export default function DocumentCreator({
  documents,
  saved,
  onSaved,
  onSignedOut,
}: Props) {
  const [draft, setDraft] = useState<DraftState>({
    document: saved?.document ?? null,
    values: saved?.values ?? {},
    skipped: saved?.skipped ?? [],
    draftId: saved?.id,
    shownDate: saved?.shownDate,
  });
  // Only the browser knows the user's date, so the prerendered page has none.
  const now = useSyncExternalStore(subscribeNever, todayIso, () => "");
  // A reopened document keeps the date it was last shown with.
  const today = draft.shownDate ?? now;
  const chosen = documents.find((item) => item.id === draft.document);
  const missing = chosen ? missingLabels(chosen, draft.values, today) : [];

  async function send(messages: ChatMessage[]) {
    try {
      const result = await postChat(messages, draft, todayIso());
      setDraft((previous) => ({
        ...previous,
        document: result.document,
        values: applyChanges(previous.values, result.updates),
        skipped: result.skipped,
        draftId: result.draftId,
      }));
      onSaved?.(result.draftId);
      return result.reply;
    } catch (failure) {
      if (signedOut(failure)) onSignedOut?.();
      throw failure;
    }
  }

  return (
    <main>
      <section className="panel">
        <h1>Legal Document Creator</h1>
        <p>Chat with the AI, check the preview, then download.</p>
        <p className="hint">
          Your messages are sent to an AI service and saved to your account
          until the server restarts.
        </p>
        <ChatPanel
          initialMessages={
            saved?.messages ?? [{ role: "assistant", content: GREETING }]
          }
          send={send}
        />
        <div className="actions">
          {missing.length > 0 && (
            <p className="warning" role="status">
              Still blank: {missing.join(", ")}.
            </p>
          )}
          <button
            type="button"
            className="secondary"
            disabled={!chosen}
            onClick={() => printAs(fileName(chosen!, draft.values))}
          >
            Download PDF
          </button>
          <p className="hint">
            Choose “Save as PDF” as the destination in the print window.
          </p>
          <p className="hint">
            Documents are drafts. Have a lawyer review them before use.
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
