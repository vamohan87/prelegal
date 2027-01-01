import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import App from "@/components/App";
import { loadDocuments } from "@/lib/templates";

const documents = loadDocuments();

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

const ACCOUNT = { email: "a@example.com" };

const SAVED = {
  id: "abc",
  document: "mutual-nda",
  values: { "party1.company": "Acme", purpose: "" },
  skipped: ["governingLaw"],
  messages: [
    { role: "assistant", content: "Hello!" },
    { role: "user", content: "An NDA for Acme" },
    { role: "assistant", content: "Noted Acme." },
  ],
  shownDate: "2026-03-05",
  updatedAt: "2026-03-05T10:00:00.000Z",
};

/** Stands in for the server, answering by method and path. */
function stubServer(routes: Record<string, () => Response>) {
  const fetch = vi.fn(async (path: string, init?: RequestInit) => {
    const route = `${init?.method ?? "GET"} ${path}`;
    if (!routes[route]) throw new Error(`Unexpected request: ${route}`);
    return routes[route]();
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const signedIn = {
  "GET /api/auth/me": () => json(ACCOUNT),
  "GET /api/drafts": () => json([SAVED]),
  "GET /api/drafts/abc": () => json(SAVED),
};

const click = async (name: string) =>
  fireEvent.click(await screen.findByRole("button", { name }));

function say(text: string) {
  fireEvent.change(screen.getByLabelText("Message"), {
    target: { value: text },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
}

const preview = () => document.querySelector("article")!.textContent;
const sent = (fetch: ReturnType<typeof stubServer>) =>
  JSON.parse(
    fetch.mock.calls.findLast(([path]) => path === "/api/chat")![1]!
      .body as string,
  );

function fillIn(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

test("asks a visitor to sign in, and shows why it failed", async () => {
  let attempts = 0;
  stubServer({
    "GET /api/auth/me": () => json({ detail: "Please sign in." }, 401),
    "POST /api/auth/signin": () =>
      attempts++
        ? json(ACCOUNT)
        : json({ detail: "Wrong email or password." }, 401),
  });
  render(<App documents={documents} />);

  await screen.findByRole("heading", { name: "Sign in" });
  expect(screen.queryByLabelText("Message")).toBeNull();

  fillIn("Email", "a@example.com");
  fillIn("Password", "password1");
  await click("Sign in");
  expect((await screen.findByRole("alert")).textContent).toContain("Wrong");

  await click("Sign in");
  await screen.findByLabelText("Message");
  screen.getByText("a@example.com");
});

test("creates an account", async () => {
  const fetch = stubServer({
    "GET /api/auth/me": () => json({}, 401),
    "POST /api/auth/signup": () => json(ACCOUNT, 201),
  });
  render(<App documents={documents} />);

  await click("Create an account");
  fillIn("Email", "a@example.com");
  fillIn("Password", "password1");
  await click("Create your account");

  await screen.findByLabelText("Message");
  expect(JSON.parse(fetch.mock.calls[1][1]!.body as string)).toEqual({
    email: "a@example.com",
    password: "password1",
  });
});

test("reopens a saved document where it was left", async () => {
  const fetch = stubServer({
    ...signedIn,
    "POST /api/chat": () =>
      json({
        reply: "More.",
        document: "mutual-nda",
        updates: [],
        skipped: [],
        draftId: "abc",
      }),
  });
  render(<App documents={documents} />);

  await click("My documents");
  await screen.findByRole("heading", { name: "Mutual NDA - Acme" });
  await click("Open");
  await screen.findByText("Noted Acme.");

  // The date last shown, not today's.
  expect(preview()).toContain("March 5, 2026");
  expect(preview()).toContain("Acme");
  expect(preview()).toContain("Draft only.");

  say("Anything else?");
  await screen.findByText("More.");
  const body = sent(fetch);
  expect(body.draftId).toBe("abc");
  expect(body.shownDate).toBe("2026-03-05");
  expect(body.values).toEqual(SAVED.values);
  expect(body.skipped).toEqual(["governingLaw"]);
  expect(body.messages).toHaveLength(4);
});

test("keeps the conversation while looking at the list", async () => {
  const fetch = stubServer({
    ...signedIn,
    "POST /api/chat": () =>
      json({
        reply: "Noted.",
        document: "mutual-nda",
        updates: [],
        skipped: [],
        draftId: "abc",
      }),
  });
  render(<App documents={documents} />);
  await screen.findByLabelText("Message");
  say("An NDA");
  await screen.findByText("Noted.");

  await click("My documents");
  await click("Open");

  screen.getByText("Noted.");
  expect(fetch.mock.calls.map(([path]) => path)).not.toContain(
    "/api/drafts/abc",
  );
});

test("starts afresh after deleting the open document", async () => {
  stubServer({
    ...signedIn,
    "DELETE /api/drafts/abc": () => new Response(null, { status: 204 }),
  });
  window.confirm = vi.fn(() => true);
  render(<App documents={documents} />);
  await click("My documents");
  await click("Open");
  await screen.findByText("Noted Acme.");

  await click("My documents");
  await click("Delete");
  await screen.findByText(/Nothing saved yet/);
  await click("New document");

  expect(screen.queryByText("Noted Acme.")).toBeNull();
});

test("keeps a document when deleting is not confirmed", async () => {
  const fetch = stubServer(signedIn);
  window.confirm = vi.fn(() => false);
  render(<App documents={documents} />);
  await click("My documents");
  await click("Delete");

  expect(fetch).toHaveBeenCalledTimes(2);
});

test("returns to sign-in when the session has ended", async () => {
  stubServer({
    ...signedIn,
    "POST /api/chat": () => json({ detail: "Please sign in." }, 401),
  });
  render(<App documents={documents} />);
  await screen.findByLabelText("Message");

  say("Hello");

  await screen.findByRole("heading", { name: "Sign in" });
});

test("forgets the document on signing out", async () => {
  stubServer({
    ...signedIn,
    "POST /api/auth/signout": () => new Response(null, { status: 204 }),
    "POST /api/auth/signin": () => json(ACCOUNT),
  });
  render(<App documents={documents} />);
  await click("My documents");
  await click("Open");
  await screen.findByText("Noted Acme.");

  await click("Sign out");
  await screen.findByRole("heading", { name: "Sign in" });
  fillIn("Email", "b@example.com");
  fillIn("Password", "password1");
  await click("Sign in");

  await screen.findByLabelText("Message");
  expect(screen.queryByText("Noted Acme.")).toBeNull();
});

const reply = (text: string) =>
  json({
    reply: text,
    document: "mutual-nda",
    updates: [],
    skipped: [],
    draftId: "abc",
  });

test("saves later turns to the draft created by the first", async () => {
  const fetch = stubServer({ ...signedIn, "POST /api/chat": () => reply("Ok.") });
  render(<App documents={documents} />);
  await screen.findByLabelText("Message");

  say("An NDA");
  await screen.findByText("Ok.");
  expect(sent(fetch).draftId).toBeUndefined();
  say("For Acme");
  await vi.waitFor(() => expect(screen.getAllByText("Ok.")).toHaveLength(2));
  expect(sent(fetch).draftId).toBe("abc");
});

test("opens a draft whose first reply arrived after leaving it", async () => {
  let respond: (response: Response) => void = () => {};
  const pending = new Promise<Response>((resolve) => (respond = resolve));
  stubServer({
    ...signedIn,
    "POST /api/chat": () => pending as unknown as Response,
  });
  render(<App documents={documents} />);
  await screen.findByLabelText("Message");
  say("An NDA for Acme");
  await click("New document");

  await act(async () => respond(reply("Late.")));
  await click("My documents");
  await click("Open");

  await screen.findByText("Noted Acme.");
});
