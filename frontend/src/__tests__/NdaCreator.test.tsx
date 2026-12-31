import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import NdaCreator from "@/components/NdaCreator";

afterEach(cleanup);

const type = (label: string, value: string) =>
  fireEvent.change(screen.getAllByLabelText(label)[0], { target: { value } });

test("shows what the user types in the document", () => {
  const { container } = render(<NdaCreator standardTermsHtml="<p>Terms</p>" />);
  const preview = () => container.querySelector("article")!.textContent;

  type("Governing law (state)", "Delaware");
  type("Company", "Acme, Inc.");
  type("MNDA term in years", "2");

  expect(preview()).toContain("Governing Law: Delaware");
  expect(preview()).toContain("Acme, Inc.");
  expect(preview()).toContain("Expires 2 years from Effective Date.");
  expect(screen.getByRole("status").textContent).not.toContain("Governing law");
});

test("downloads by printing, with a descriptive file name", () => {
  let titleWhilePrinting = "";
  window.print = vi.fn(() => {
    titleWhilePrinting = document.title;
    window.dispatchEvent(new Event("afterprint"));
  });
  document.title = "Mutual NDA Creator";
  render(<NdaCreator standardTermsHtml="" />);

  type("Company", "Acme");
  fireEvent.click(screen.getByRole("button", { name: "Download PDF" }));

  expect(titleWhilePrinting).toBe("Mutual NDA - Acme");
  expect(document.title).toBe("Mutual NDA Creator");
});

test("leaves no blank placeholder on the term option not chosen", () => {
  const { container } = render(<NdaCreator standardTermsHtml="" />);

  fireEvent.click(screen.getByLabelText("Continues until terminated"));
  fireEvent.click(screen.getByLabelText("In perpetuity"));

  expect(container.querySelector("article")!.textContent).not.toContain(
    "[number of years]",
  );
});
