import type { Change, Values } from "./documents";

export type ChatMessage = { role: "user" | "assistant"; content: string };

// Within the server's limits. The current values are sent with every request, so
// dropping old messages loses little.
const MAX_MESSAGES = 40;
const MAX_MESSAGE_LENGTH = 8000;

const FAILED = "The message could not be sent. Please try again.";

/** Where the draft stands. The server keeps nothing, so all of it is sent. */
export type DraftState = {
  document: string | null;
  values: Values;
  skipped: string[];
};

export type ChatResult = {
  reply: string;
  document: string | null;
  updates: Change[];
  skipped: string[];
};

/** Sends the conversation and the draft to the AI. */
export async function postChat(
  messages: ChatMessage[],
  draft: DraftState,
  today: string,
): Promise<ChatResult> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      messages: messages.slice(-MAX_MESSAGES).map(({ role, content }) => ({
        role,
        content: content.slice(0, MAX_MESSAGE_LENGTH),
      })),
      ...draft,
      today,
    }),
  }).catch(() => {
    throw new Error(FAILED);
  });

  if (!response.ok) {
    // The server's own errors carry a readable message; validation errors do not.
    const body = await response.json().catch(() => null);
    throw new Error(typeof body?.detail === "string" ? body.detail : FAILED);
  }
  return response.json();
}
