import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import NdaCreator from "@/components/NdaCreator";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

/** Stands in for the server: one response for each message sent. */
function stubChat(...responses: Response[]) {
  const fetch = vi.fn();
  responses.forEach((response) => fetch.mockResolvedValueOnce(response));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const requestBody = (fetch: ReturnType<typeof stubChat>, call: number) =>
  JSON.parse(fetch.mock.calls[call][1].body);

const input = () => screen.getByLabelText<HTMLTextAreaElement>("Message");

function say(text: string) {
  fireEvent.change(input(), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
}

function renderCreator() {
  const { container } = render(<NdaCreator standardTermsHtml="<p>Terms</p>" />);
  return () => container.querySelector("article")!.textContent;
}

test("fills the document from the AI's changes, turn by turn", async () => {
  const fetch = stubChat(
    json({
      reply: "Noted Acme.",
      updates: {
        governingLaw: "Delaware",
        mndaTermYears: "2",
        jurisdiction: null,
        party1: { company: "Acme, Inc.", name: null },
        party2: null,
      },
    }),
    json({
      reply: "Noted Jane.",
      updates: { party1: { name: "Jane Roe" }, party2: { company: "Globex" } },
    }),
  );
  const preview = renderCreator();

  say("Acme, Inc., Delaware law, two years");
  await screen.findByText("Noted Acme.");
  expect(preview()).toContain("Governing Law: Delaware");
  expect(preview()).toContain("Expires 2 years from Effective Date.");
  expect(screen.getByRole("status").textContent).not.toContain("Governing law");

  say("Jane Roe signs for Acme; the other side is Globex");
  await screen.findByText("Noted Jane.");
  expect(preview()).toContain("Acme, Inc.");
  expect(preview()).toContain("Jane Roe");
  expect(preview()).toContain("Globex");

  const second = requestBody(fetch, 1);
  expect(second.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(second.fields.parties[0].company).toBe("Acme, Inc.");
  expect(second.messages.map((m: { role: string }) => m.role)).toEqual([
    "assistant",
    "user",
    "assistant",
    "user",
  ]);
});

test("keeps the message and the document when sending fails", async () => {
  stubChat(json({ detail: "AI chat is not configured on this server." }, 503));
  const preview = renderCreator();
  const before = preview();

  say("Delaware law");

  expect((await screen.findByRole("alert")).textContent).toContain(
    "not configured",
  );
  expect(input().value).toBe("Delaware law");
  expect(screen.getByRole("log").textContent).not.toContain("Delaware law");
  expect(preview()).toBe(before);
});

test("reports a network failure in plain words", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("boom")));
  renderCreator();

  say("Hello");

  expect((await screen.findByRole("alert")).textContent).toContain(
    "could not be sent",
  );
});

test("sends on Enter, not on Shift+Enter, and one message at a time", async () => {
  let answer: (response: Response) => void = () => {};
  const fetch = vi.fn(
    () => new Promise<Response>((resolve) => (answer = resolve)),
  );
  vi.stubGlobal("fetch", fetch);
  renderCreator();

  fireEvent.change(input(), { target: { value: "One" } });
  fireEvent.keyDown(input(), { key: "Enter", shiftKey: true });
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.keyDown(input(), { key: "Enter" });

  fireEvent.change(input(), { target: { value: "Two" } });
  fireEvent.keyDown(input(), { key: "Enter" });
  expect(fetch).toHaveBeenCalledTimes(1);

  answer(json({ reply: "Done.", updates: {} }));
  await screen.findByText("Done.");
  expect(input().value).toBe("Two");
});

test("shows markup in a reply as text", async () => {
  stubChat(json({ reply: "<img src=x>", updates: {} }));
  const { container } = render(<NdaCreator standardTermsHtml="" />);

  say("Hello");

  await screen.findByText("<img src=x>");
  expect(container.querySelector("img")).toBeNull();
});

test("downloads by printing, with a descriptive file name", async () => {
  stubChat(json({ reply: "Done.", updates: { party1: { company: "Acme" } } }));
  let titleWhilePrinting = "";
  window.print = vi.fn(() => {
    titleWhilePrinting = document.title;
    window.dispatchEvent(new Event("afterprint"));
  });
  document.title = "Mutual NDA Creator";
  renderCreator();

  say("Acme");
  await screen.findByText("Done.");
  fireEvent.click(screen.getByRole("button", { name: "Download PDF" }));

  expect(titleWhilePrinting).toBe("Mutual NDA - Acme");
  expect(document.title).toBe("Mutual NDA Creator");
});

test("leaves no blank placeholder on the term option not chosen", async () => {
  stubChat(
    json({
      reply: "Done.",
      updates: {
        mndaTerm: "until-terminated",
        confidentialityTerm: "perpetuity",
      },
    }),
  );
  const preview = renderCreator();

  say("Until terminated, and confidential forever");

  await waitFor(() => expect(preview()).toContain("☒Continues"));
  expect(preview()).toContain("☒In perpetuity.");
  expect(preview()).not.toContain("[number of years]");
});
