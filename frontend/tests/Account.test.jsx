// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import Account from "../src/components/Account.jsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("the account screens keep setup instructions out of the form", () => {
  render(<Account />);
  expect(document.body.textContent).not.toMatch(/import_journal|python|virtual environment/i);
  const field = screen.getByLabelText("Password");
  fireEvent.change(field, { target: { value: "example password" } });
  fireEvent.click(screen.getByRole("button", { name: "Show password" }));
  expect(field.minLength).toBe(8);
  expect(field.type).toBe("text");
  fireEvent.click(screen.getByText("Create account"));
  expect(screen.getByLabelText("Password").type).toBe("password");
  expect(screen.getByLabelText("Password").value).toBe("");
  expect(screen.getByText("Use at least 8 characters.")).toBeTruthy();
  expect(document.body.textContent).not.toMatch(/import_journal|python|virtual environment/i);
});

test("sign in shows a readable error without exposing server details", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 500 })));
  render(<Account />);
  fireEvent.submit(screen.getByLabelText("Password").form);
  expect((await screen.findByRole("alert")).textContent).toContain("try again");
});

test("an unavailable journal offers a retry", () => {
  render(<Account unavailable />);
  expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  expect(document.body.textContent).not.toMatch(/FastAPI/);
});
