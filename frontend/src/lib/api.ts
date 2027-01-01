/** Calls to the backend: accounts and saved documents. */

import type { ChatMessage } from "./chat";
import type { Values } from "./documents";

/** A failed call, with a message fit to show. Status 0 means no answer. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export const signedOut = (failure: unknown) =>
  failure instanceof ApiError && failure.status === 401;

export async function request(
  path: string,
  failed: string,
  { method = "GET", body }: { method?: string; body?: unknown } = {},
): Promise<Response> {
  const response = await fetch(path, {
    method,
    ...(body !== undefined && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  }).catch(() => {
    throw new ApiError(failed, 0);
  });

  if (!response.ok) {
    // The server's own errors carry a readable message; validation errors do not.
    const error = await response.json().catch(() => null);
    throw new ApiError(
      typeof error?.detail === "string" ? error.detail : failed,
      response.status,
    );
  }
  return response;
}

export type Account = { email: string };

export type DraftSummary = {
  id: string;
  document: string | null;
  values: Values;
  updatedAt: string;
};

export type SavedDraft = DraftSummary & {
  skipped: string[];
  messages: ChatMessage[];
  shownDate: string;
};

const FAILED = "Something went wrong. Please try again.";

export const getAccount = (): Promise<Account> =>
  request("/api/auth/me", FAILED).then((response) => response.json());

export const authenticate = (
  action: "signin" | "signup",
  email: string,
  password: string,
): Promise<Account> =>
  request(`/api/auth/${action}`, FAILED, {
    method: "POST",
    body: { email, password },
  }).then((response) => response.json());

export const signOut = () =>
  request("/api/auth/signout", "Could not sign out. Please try again.", {
    method: "POST",
  });

export const listDrafts = (): Promise<DraftSummary[]> =>
  request("/api/drafts", "Your documents could not be loaded.").then((response) =>
    response.json(),
  );

export const getDraft = (id: string): Promise<SavedDraft> =>
  request(`/api/drafts/${id}`, "The document could not be opened.").then(
    (response) => response.json(),
  );

export const deleteDraft = (id: string) =>
  request(`/api/drafts/${id}`, "The document could not be deleted.", {
    method: "DELETE",
  });
