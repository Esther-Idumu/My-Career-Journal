// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import App from "../src/App.jsx";
import Account from "../src/components/Account.jsx";
import { accountError, itemError, reportError, textError, validDay } from "../src/utils/validation.js";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

test("invalid entry stays in the form without sending the request", () => {
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  render(<App user={{id:"owner",email:"owner@example.org"}} />);
  fireEvent.click(screen.getByText("New entry"));
  const title = screen.getByLabelText("Title");
  title.value = "O'Brien";
  title.form.elements.notes.value = "x".repeat(20001);
  fireEvent.submit(title.form);
  expect(screen.getByRole("alert").textContent).toContain("20000");
  expect(title.value).toBe("O'Brien");
  expect(request).not.toHaveBeenCalled();
});

test("signup checks the actual filled email and password", () => {
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  render(<Account />);
  fireEvent.click(screen.getByText("Create account"));
  const email = screen.getByLabelText("Email address");
  email.value = "a..b@example.org";
  screen.getByLabelText("Password").value = "testpass";
  fireEvent.submit(email.form);
  expect(screen.getByRole("alert").textContent).toContain("email");
  expect(request).not.toHaveBeenCalled();
  expect(accountError("me@example.org","        ",true)).toBeTruthy();
  expect(accountError("me@example.org","  abcdef",true)).toBeFalsy();
});

test("validates reviews, answers, goals and free-form entry text", () => {
  const item = {title:"Title",day:"2028-02-29",area:"Work",unit:"weeks",interval:1,questions:["Good?"]};
  const check = (v, group = "reviews") => itemError({...item,...v},group,["Work"]);
  expect(check({})).toBeFalsy();
  expect(check({interval:1.5})).toBeTruthy();
  expect(check({questions:Array(51).fill("Question")})).toBeTruthy();
  expect(check({questions:["a".repeat(501)]})).toBeTruthy();
  expect(check({notes:"x".repeat(10001)},"goals")).toBeTruthy();
  expect(check({notes:"O'Brien: SELECT * FROM notes; 📓"},"entries")).toBeFalsy();
  expect(textError("  ","answer",10000)).toBeTruthy();
  expect(textError("a".repeat(10001),"answer",10000)).toBeTruthy();
});

test("rejects invalid calendar days and bounds report work", () => {
  expect(validDay("2027-02-29")).toBe(false);
  expect(validDay("2027-02-28")).toBe(true);
  const day = "2027-02-28";
  const j = {entries: Array(501).fill({day,title:"Title",notes:"Notes"})};
  expect(reportError({start:day,end:"2027-02-01"},j)).toContain("end date");
  expect(reportError({start:day,end:day},j)).toContain("too large");
});
