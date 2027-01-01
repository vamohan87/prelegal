"use client";

import { useState } from "react";
import { authenticate, type Account } from "@/lib/api";

const MODES = {
  signin: {
    title: "Sign in",
    other: "signup",
    prompt: "New to Prelegal?",
    switchTo: "Create an account",
  },
  signup: {
    title: "Create your account",
    other: "signin",
    prompt: "Already have an account?",
    switchTo: "Sign in instead",
  },
} as const;

export default function AuthForm({
  onSignedIn,
}: {
  onSignedIn: (account: Account) => void;
}) {
  const [mode, setMode] = useState<keyof typeof MODES>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const { title, other, prompt, switchTo } = MODES[mode];

  async function submit() {
    setPending(true);
    setError("");
    try {
      onSignedIn(await authenticate(mode, email, password));
    } catch (failure) {
      setError((failure as Error).message);
      setPending(false);
    }
  }

  return (
    <div className="auth">
      <div className="auth-intro">
        <h1>Prelegal</h1>
        <p>
          Draft Common Paper agreements by chatting with an AI, and come back to
          them later.
        </p>
      </div>
      <div className="card">
        <h2>{title}</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete={
                mode === "signup" ? "new-password" : "current-password"
              }
              required
              minLength={mode === "signup" ? 8 : undefined}
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {mode === "signup" && <p className="hint">At least 8 characters.</p>}
          {error && (
            <p className="warning" role="alert">
              {error}
            </p>
          )}
          <button type="submit" disabled={pending}>
            {title}
          </button>
        </form>
        <p className="switch">
          {prompt}{" "}
          <button
            type="button"
            className="link"
            onClick={() => {
              setMode(other);
              setError("");
            }}
          >
            {switchTo}
          </button>
        </p>
        <p className="hint">
          This is an early version: accounts and documents are cleared when the
          server restarts. Documents are drafts and need legal review.
        </p>
      </div>
    </div>
  );
}
