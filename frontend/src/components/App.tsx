"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getAccount,
  getDraft,
  signOut,
  type Account,
  type SavedDraft,
} from "@/lib/api";
import type { DraftDocument } from "@/lib/documents";
import AuthForm from "./AuthForm";
import DocumentCreator from "./DocumentCreator";
import SavedDrafts from "./SavedDrafts";

/** The document open in the editor. A new key starts the editor afresh. */
type Workspace = { key: number; saved?: SavedDraft };

/** Signs the user in, then switches between the editor and saved documents. */
export default function App({ documents }: { documents: DraftDocument[] }) {
  // Undefined until the server has said whether the browser is signed in.
  const [account, setAccount] = useState<Account | null>();
  const [view, setView] = useState<"editor" | "list">("editor");
  const [workspace, setWorkspace] = useState<Workspace>({ key: 0 });
  const [error, setError] = useState("");
  // The saved id of the document in the editor, if it has one.
  const openId = useRef<string>(undefined);
  // An editor that has been replaced may still get a reply; this tells them apart.
  const currentKey = useRef(0);

  useEffect(() => {
    getAccount().then(setAccount, () => setAccount(null));
  }, []);

  const open = useCallback((saved?: SavedDraft) => {
    openId.current = saved?.id;
    currentKey.current += 1;
    setWorkspace({ key: currentKey.current, saved });
    setView("editor");
    setError("");
  }, []);

  const leave = useCallback(() => {
    open();
    setAccount(null);
  }, [open]);

  if (account === undefined) {
    return <p className="loading">Loading Prelegal…</p>;
  }
  if (account === null) {
    return <AuthForm onSignedIn={setAccount} />;
  }

  async function handleSignOut() {
    try {
      await signOut();
      leave();
    } catch (failure) {
      setError((failure as Error).message);
    }
  }

  async function resume(id: string) {
    // Already open: going back to it keeps a reply that is still on its way.
    if (id === openId.current) setView("editor");
    else open(await getDraft(id));
  }

  return (
    <>
      <header className="topbar">
        <span className="brand">Prelegal</span>
        <nav aria-label="Documents">
          <button type="button" onClick={() => open()}>
            New document
          </button>
          <button
            type="button"
            aria-current={view === "list" ? "page" : undefined}
            onClick={() => setView("list")}
          >
            My documents
          </button>
        </nav>
        <span className="email">{account.email}</span>
        <button type="button" onClick={handleSignOut}>
          Sign out
        </button>
      </header>
      {error && (
        <p className="warning banner" role="alert">
          {error}
        </p>
      )}
      {/* Hidden rather than removed, so that the conversation is kept. */}
      <div hidden={view !== "editor"}>
        <DocumentCreator
          key={workspace.key}
          documents={documents}
          saved={workspace.saved}
          onSaved={(id) => {
            if (workspace.key === currentKey.current) openId.current = id;
          }}
          onSignedOut={leave}
        />
      </div>
      {view === "list" && (
        <SavedDrafts
          documents={documents}
          onResume={resume}
          onDeleted={(id) => {
            if (id !== openId.current) return;
            open();
            setView("list");
          }}
          onSignedOut={leave}
        />
      )}
    </>
  );
}
