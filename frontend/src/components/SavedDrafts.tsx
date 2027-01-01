"use client";

import { useCallback, useEffect, useState } from "react";
import {
  deleteDraft,
  listDrafts,
  signedOut,
  type DraftSummary,
} from "@/lib/api";
import { fileName, type DraftDocument } from "@/lib/documents";

type Props = {
  documents: DraftDocument[];
  onResume: (id: string) => Promise<void>;
  onDeleted: (id: string) => void;
  onSignedOut: () => void;
};

/** The user's saved documents, the latest first. */
export default function SavedDrafts({
  documents,
  onResume,
  onDeleted,
  onSignedOut,
}: Props) {
  const [drafts, setDrafts] = useState<DraftSummary[]>();
  const [error, setError] = useState("");

  const fail = useCallback(
    (failure: unknown) => {
      if (signedOut(failure)) onSignedOut();
      else setError((failure as Error).message);
    },
    [onSignedOut],
  );

  useEffect(() => {
    listDrafts().then(setDrafts, fail);
  }, [fail]);

  const name = (draft: DraftSummary) => {
    const chosen = documents.find((item) => item.id === draft.document);
    return chosen ? fileName(chosen, draft.values) : "No document chosen yet";
  };

  async function resume(id: string) {
    setError("");
    await onResume(id).catch(fail);
  }

  async function remove(draft: DraftSummary) {
    if (!window.confirm(`Delete “${name(draft)}”? This cannot be undone.`)) {
      return;
    }
    setError("");
    try {
      await deleteDraft(draft.id);
      setDrafts((current) => current?.filter((item) => item.id !== draft.id));
      onDeleted(draft.id);
    } catch (failure) {
      fail(failure);
    }
  }

  return (
    <div className="saved">
      <h1>My documents</h1>
      {error && (
        <p className="warning" role="alert">
          {error}
        </p>
      )}
      {!drafts && !error && <p className="hint">Loading…</p>}
      {drafts?.length === 0 && (
        <p className="card">
          Nothing saved yet. A document is saved as soon as the AI replies.
        </p>
      )}
      <ul>
        {drafts?.map((draft) => (
          <li key={draft.id} className="card">
            <div>
              <h2>{name(draft)}</h2>
              <p className="hint">
                Last saved {new Date(draft.updatedAt).toLocaleString()}
              </p>
            </div>
            <button type="button" onClick={() => void resume(draft.id)}>
              Open
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => void remove(draft)}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
