import { request } from "./api";
import type { Change, Values } from "./documents";

export type ChatMessage = { role: "user" | "assistant"; content: string };

// Within the server's limits. The current values are sent with every request, so
// dropping old messages loses little.
const MAX_MESSAGES = 40;
const MAX_MESSAGE_LENGTH = 8000;

const FAILED = "The message could not be sent. Please try again.";

/** Where the draft stands. All of it is sent, and the server saves the result. */
export type DraftState = {
  document: string | null;
  values: Values;
  skipped: string[];
  /** The saved copy, once the first reply has created it. */
  draftId?: string;
  /** The date on show in place of "today", if not today's. */
  shownDate?: string;
};

export type ChatResult = {
  reply: string;
  document: string | null;
  updates: Change[];
  skipped: string[];
  draftId: string;
};

/** Sends the conversation and the draft to the AI. */
export async function postChat(
  messages: ChatMessage[],
  draft: DraftState,
  today: string,
): Promise<ChatResult> {
  const response = await request("/api/chat", FAILED, {
    method: "POST",
    body: {
      messages: messages.slice(-MAX_MESSAGES).map(({ role, content }) => ({
        role,
        content: content.slice(0, MAX_MESSAGE_LENGTH),
      })),
      ...draft,
      today,
    },
  });
  return response.json();
}
