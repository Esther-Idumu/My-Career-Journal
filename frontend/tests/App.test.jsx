// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, test, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import App from "../src/App.jsx";

const user = { id: 2, email: "user@example.org" };
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test("browsing dates keeps the entry editor closed", () => {
  render(<App user={user} />);
  const date = screen.getByLabelText("Choose date");
  const today = date.value;
  fireEvent.click(screen.getByTitle("Next week"));
  expect(date.value).not.toBe(today);
  fireEvent.click(screen.getByTitle("Previous week"));
  fireEvent.click(screen.getByText("Wed"));
  fireEvent.click(screen.getByTitle("Go to today"));
  expect(date.value).toBe(today);
  expect(screen.queryByLabelText("Title")).toBeNull();
  fireEvent.click(screen.getByText("New entry"));
  expect(document.activeElement.name).toBe("title");
});

test("sidebar choice survives a reload", () => {
  const view = render(<App user={user} />);
  fireEvent.click(screen.getByTitle("Collapse sidebar"));
  view.unmount();
  render(<App user={user} />);
  expect(screen.queryByRole("complementary")).toBeNull();
  fireEvent.click(screen.getByTitle("Expand sidebar"));
  expect(screen.getByRole("complementary")).toBeTruthy();
});

test("saves the chosen scene and palette together", async () => {
  const request = vi.fn(async (_, options) => ({
    ok: true,
    json: async () => JSON.parse(options.body),
  }));
  vi.stubGlobal("fetch", request);
  render(<App user={user} />);
  fireEvent.click(screen.getByTitle("Change calendar artwork"));
  expect(screen.getAllByRole("radio")).toHaveLength(11);
  fireEvent.change(screen.getByLabelText("Calendar palette"), {
    target: { value: "Rose" },
  });
  fireEvent.click(screen.getByLabelText("Forest"));
  fireEvent.click(screen.getByText("Save"));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(JSON.parse(request.mock.calls[0][1].body)).toMatchObject({
    scene: "Forest",
    palette: "Rose",
  });
});

test("previews, cancels and saves a theme for the calendar and sign-in", async () => {
  const request = vi.fn(async (_, options) => ({
    ok: true,
    json: async () => JSON.parse(options.body),
  }));
  vi.stubGlobal("fetch", request);
  const view = render(<App user={user} />);
  const root = view.container.firstChild;
  const art = () => root.style.getPropertyValue("--desk");
  const before = art();
  expect(root.querySelector(".journalDesk .desk")).toBeTruthy();
  expect(screen.getByTitle("Collapse sidebar").closest("aside")).toBeTruthy();
  fireEvent.click(screen.getByTitle("Appearance"));
  fireEvent.keyDown(screen.getByLabelText("Color wheel"), {
    key: "ArrowRight",
  });
  expect(art()).not.toBe(before);
  fireEvent.click(screen.getByTitle("Close"));
  expect(art()).toBe(before);
  expect(request).not.toHaveBeenCalled();
  fireEvent.click(screen.getByTitle("Appearance"));
  fireEvent.change(screen.getByLabelText("Custom accent"), {
    target: { value: "#139f78" },
  });
  fireEvent.click(screen.getByText("Dark"));
  fireEvent.click(screen.getByText("Save"));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  const data = JSON.parse(request.mock.calls[0][1].body);
  expect(data.recentColors).toEqual(["#139f78", "#173967"]);
  expect(JSON.parse(localStorage.getItem("journal-theme"))).toEqual({
    color: "#139f78",
    dark: true,
  });
  const saved = art();
  view.unmount();
  const { default: Account } = await import("../src/components/Account.jsx");
  const login = render(<Account />);
  expect(login.container.firstChild.style.getPropertyValue("--desk")).toBe(
    saved,
  );
  login.unmount();
  render(<App user={user} data={data} />);
  fireEvent.click(screen.getByTitle("Appearance"));
  fireEvent.click(screen.getByTitle("#173967"));
  expect(screen.getByLabelText("Custom accent").value).toBe("#173967");
});

test("legacy servers retain recent colors for this account until an upgraded save", async () => {
  const { savedJournal, restoreColors, recentColors } =
    await import("../src/utils/theme.js");
  const colors = recentColors("#abcd01", "#123456", ["#ABCD01", "#777777"]);
  const journal = { version: 1 };
  expect(savedJournal(journal, colors, 2).recentColors).toEqual([
    "#abcd01",
    "#123456",
    "#777777",
  ]);
  expect(restoreColors(journal, 2).recentColors).toEqual(colors);
  expect(restoreColors(journal, 3).recentColors).toBeUndefined();
  savedJournal({ ...journal, recentColors: colors }, colors, 2);
  expect(localStorage.getItem("recent-colors-2")).toBeNull();
});

test("creates, recolors and deletes an empty area without shifting other colors", async () => {
  const request = vi.fn(async (_, options) => ({
    ok: true,
    json: async () => JSON.parse(options.body),
  }));
  vi.stubGlobal("fetch", request);
  render(<App user={user} />);
  const click = async (text) => {
    fireEvent.click(screen.getByText(text));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    return JSON.parse(request.mock.calls.at(-1)[1].body);
  };
  fireEvent.click(screen.getByTitle("New area"));
  fireEvent.change(screen.getByLabelText("Area name"), {
    target: { value: "Art" },
  });
  fireEvent.change(screen.getByLabelText("Custom tag color"), {
    target: { value: "#445588" },
  });
  const created = await click("Create area");
  expect(created.areaColors.Art).toBe("#445588");
  fireEvent.click(screen.getByTitle("Edit area Art"));
  fireEvent.change(screen.getByLabelText("Custom tag color"), {
    target: { value: "#558844" },
  });
  const updated = await click("Save changes");
  expect(updated.areaColors.Art).toBe("#558844");
  fireEvent.click(screen.getByTitle("Edit area Work"));
  fireEvent.click(screen.getByText("Delete area"));
  const deleted = await click("Confirm deletion");
  expect(deleted.areas).not.toContain("Work");
  expect(deleted.areaColors.Learning).toBe(created.areaColors.Learning);
  expect(deleted.areaColors.Art).toBe("#558844");
});
test("deleting an occupied area preserves every item and review history", async () => {
  const request = vi.fn(async (_, options) => ({
    ok: true,
    json: async () => JSON.parse(options.body),
  }));
  vi.stubGlobal("fetch", request);
  const item = { area: "Work", day: "2026-01-01", title: "Progress" };
  const history = [{ day: "2026-01-01", answers: [] }];
  render(
    <App
      user={user}
      data={{
        areas: ["Work", "Learning"],
        entries: [item],
        goals: [item],
        reviews: [{ ...item, history }],
      }}
    />,
  );
  fireEvent.click(screen.getByTitle("Edit area Work"));
  fireEvent.click(screen.getByText("Delete area"));
  expect(screen.getByText("Move and delete").disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Move to"), {
    target: { value: "Learning" },
  });
  fireEvent.click(screen.getByText("Move and delete"));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  const data = JSON.parse(request.mock.calls[0][1].body);
  for (const group of ["entries", "goals", "reviews"])
    expect(data[group][0].area).toBe("Learning");
  expect(data.reviews[0].history).toEqual(history);
});

test("Today follows local midnight and stays distinct from a selected date", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 27, 23, 59, 59));
  render(<App user={user} />);
  const input = screen.getByLabelText("Choose date");
  const marked = () =>
    document.querySelector('[aria-current="date"] strong')?.textContent;
  expect(marked()).toBe("27");
  const tag = screen.getByTitle("Go to today");
  expect(tag.closest(".calendar section")).toBeTruthy();
  expect(tag.textContent).toBe("Today");
  fireEvent.click(screen.getByText("26"));
  expect(tag.textContent).toBe("Yesterday");
  fireEvent.click(screen.getByText("25"));
  expect(tag.textContent).toBe("2 days ago");
  fireEvent.click(tag);
  act(() => vi.advanceTimersByTime(1000));
  expect(marked()).toBe("28");
  expect(input.value).toBe("2026-12-28");
  fireEvent.click(screen.getByText("Wed"));
  expect(input.value).toBe("2026-12-30");
  expect(marked()).toBe("28");
  act(() => vi.advanceTimersByTime(86400000));
  expect(marked()).toBe("29");
  expect(tag.textContent).toBe("Tomorrow");
  expect(input.value).toBe("2026-12-30");
  fireEvent.click(screen.getByTitle("Next week"));
  expect(marked()).toBeUndefined();
  expect(tag.textContent).toBe("In 1 week");
  fireEvent.click(screen.getByTitle("Go to today"));
  expect(input.value).toBe("2026-12-29");
});
