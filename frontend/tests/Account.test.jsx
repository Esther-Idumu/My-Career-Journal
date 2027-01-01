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
  expect(document.body.textContent).not.toMatch(
    /import_journal|python|virtual environment/i,
  );
  const field = screen.getByLabelText("Password");
  fireEvent.change(field, { target: { value: "example password" } });
  fireEvent.click(screen.getByRole("button", { name: "Show password" }));
  expect(field.minLength).toBe(8);
  expect(field.type).toBe("text");
  fireEvent.click(screen.getByText("Create account"));
  expect(screen.getByLabelText("Password").type).toBe("password");
  expect(screen.getByLabelText("Password").value).toBe("");
  expect(screen.getByText("Use at least 8 characters.")).toBeTruthy();
  expect(document.body.textContent).not.toMatch(
    /import_journal|python|virtual environment/i,
  );
});

test("sign in shows a readable error without exposing server details", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: false, status: 500 })),
  );
  render(<Account />);
  screen.getByLabelText("Email address").value = "demo@example.org";
  screen.getByLabelText("Password").value = "sample password";
  fireEvent.submit(screen.getByLabelText("Password").form);
  expect((await screen.findByRole("alert")).textContent).toContain("try again");
});

test("an unavailable journal offers a retry", () => {
  render(<Account unavailable />);
  expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  expect(document.body.textContent).not.toMatch(/FastAPI/);
});

test.each(["login", "register"])(
  "submits browser-filled values on %s without change events",
  async (action) => {
    const request = vi.fn(async () => ({ ok: false, status: 401 }));
    vi.stubGlobal("fetch", request);
    render(<Account />);
    if (action === "register")
      fireEvent.click(screen.getByText("Create account"));
    const email = screen.getByLabelText("Email address");
    const password = screen.getByLabelText("Password");
    expect(email.autocomplete).toBe("username");
    expect(password.autocomplete).toBe(
      action === "login" ? "current-password" : "new-password",
    );
    expect(password.id).toBe(password.autocomplete);
    email.value = "\u200BTest+phone@example.org\u00a0";
    const exact = " AbC+9&\u00e9\u200B ";
    password.value = exact;
    fireEvent.click(screen.getByLabelText("Show password"));
    fireEvent.click(email.form.querySelector('button[type="submit"]'));
    await screen.findByRole("alert");
    expect(request).toHaveBeenCalledTimes(1);
    const [url, options] = request.mock.calls[0];
    expect(url).toBe("/api/" + action);
    expect(JSON.parse(options.body)).toEqual({
      email: "Test+phone@example.org",
      password: exact,
    });
  },
);
test("incomplete autofill does not send a sign-in request", () => {
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  render(<Account />);
  const email = screen.getByLabelText("Email address");
  email.value = "demo@example.org";
  fireEvent.submit(email.form);
  expect(request).not.toHaveBeenCalled();
});

test("a rate limit gives a wait time and preserves the login form", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => ({
    ok: false, status: 429, headers: new Headers({ "Retry-After": "89" }),
  })));
  render(<Account />);
  const email = screen.getByLabelText("Email address");
  email.value = "demo@example.org";
  screen.getByLabelText("Password").value = "testpass";
  fireEvent.submit(email.form);
  expect((await screen.findByRole("alert")).textContent).toContain("2 minutes");
  expect(email.value).toBe("demo@example.org");
});
