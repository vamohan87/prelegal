"use client";

import { useEffect, useRef, useState } from "react";
import type { ChatMessage } from "@/lib/chat";

type Props = {
  /** The greeting, or a saved conversation. */
  initialMessages: ChatMessage[];
  /** Sends the conversation so far and resolves to the AI's reply. */
  send: (messages: ChatMessage[]) => Promise<string>;
};

export default function ChatPanel({ initialMessages, send }: Props) {
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  // Keep the newest message in view.
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, pending]);

  async function submit() {
    const content = draft.trim();
    if (!content || pending) return;

    const conversation: ChatMessage[] = [
      ...messages,
      { role: "user", content },
    ];
    setMessages(conversation);
    setDraft("");
    setError("");
    setPending(true);
    input.current?.focus();

    try {
      const reply = await send(conversation);
      setMessages([...conversation, { role: "assistant", content: reply }]);
    } catch (failure) {
      // Put the message back, so that it can be sent again.
      setMessages(messages);
      setDraft((current) => current || content);
      setError((failure as Error).message);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="chat">
      <div className="messages" role="log" aria-label="Chat" ref={log}>
        {messages.map((message, index) => (
          <p key={index} className={`message ${message.role}`}>
            <span className="visually-hidden">
              {message.role === "user" ? "You: " : "AI: "}
            </span>
            {message.content}
          </p>
        ))}
        {pending && <p className="message assistant">Thinking…</p>}
      </div>

      {error && (
        <p className="warning" role="alert">
          {error}
        </p>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <textarea
          ref={input}
          aria-label="Message"
          placeholder="Type your message"
          rows={3}
          maxLength={4000}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends; Shift+Enter starts a new line.
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) {
              return;
            }
            e.preventDefault();
            void submit();
          }}
        />
        <button type="submit" disabled={pending || !draft.trim()}>
          Send
        </button>
      </form>
    </div>
  );
}
