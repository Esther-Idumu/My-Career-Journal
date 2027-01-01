// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import App from "../src/App.jsx";

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal("scrollTo", vi.fn());
  // jsdom does not yet implement native modal dialog methods.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  localStorage.setItem("collapsed-2", "yes");
  render(<App user={{ id: 2, email: "mobile@example.org" }} />);
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  delete HTMLDialogElement.prototype.showModal;
  delete HTMLDialogElement.prototype.close;
});
const tap = (name) => fireEvent.click(screen.getByRole("button", { name }));

test("mobile pages remain available with the desktop sidebar collapsed", () => {
  const tabs = screen.getByRole("navigation", { name: "Journal" });
  expect(within(tabs).getAllByRole("button")).toHaveLength(5);
  expect(screen.queryByText("Write an entry")).toBeNull();
  tap("New entry");
  expect(screen.getByLabelText("Title")).toBeTruthy();
  fireEvent.click(screen.getByTitle("Close"));
  tap("Goals");
  expect(screen.getByRole("heading", { name: "Goals" })).toBeTruthy();
  tap("Roadmaps");
  expect(screen.getByRole("heading",{name:"Roadmaps"})).toBeTruthy();
  tap("Reviews");
  expect(screen.getByText("New checklist")).toBeTruthy();
});

test("the area sheet filters entries and opens the editor", () => {
  tap("Filter by area: All areas");
  tap("Personal projects");
  expect(screen.queryByRole("dialog")).toBeNull();
  tap("Filter by area: Personal projects");
  tap("Edit area Personal projects");
  expect(screen.getByLabelText("Area name").value).toBe("Personal projects");
});

test("settings gives access to appearance and artwork", () => {
  tap("Settings");
  expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy();
  tap("Calendar artwork");
  expect(screen.getByLabelText("Calendar palette")).toBeTruthy();
});
