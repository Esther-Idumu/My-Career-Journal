// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, test, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import App from "../src/App.jsx";
import { bounds, goalTree, parentChoices } from "../src/utils/goals.js";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

test("date periods include leap day, week and quarter boundaries", () => {
  expect(bounds("2028-02-29", "daily")).toEqual(["2028-02-29", "2028-02-29"]);
  expect(bounds("2027-01-01", "weekly")).toEqual(["2026-12-28", "2027-01-03"]);
  expect(bounds("2028-02-03", "monthly")).toEqual(["2028-02-01", "2028-02-29"]);
  expect(bounds("2027-06-30", "quarterly")).toEqual([
    "2027-04-01",
    "2027-06-30",
  ]);
  expect(bounds("2027-07-01", "yearly")).toEqual(["2027-01-01", "2027-12-31"]);
});
const base = {
  area: "Work",
  priority: "high",
  start: "2027-01-01",
  day: "2027-12-31",
  status: "not_started",
  period: "yearly",
  version: 1,
};
const goals = [
  { ...base, id: "a", title: "Animation" },
  { ...base, id: "b", title: "Shapes", parent: "a", period: "monthly" },
  {
    ...base,
    id: "c",
    title: "Lines",
    parent: "b",
    period: "daily",
    done: true,
    status: "completed",
  },
  { ...base, id: "d", title: "Circles", parent: "b", period: "daily" },
  { ...base, id: "e", title: "Paused work", parent: "a", status: "cancelled" },
];

test("leaf progress rolls up without double counting or circular parent choices", () => {
  const rows = goalTree(goals, "2028-01-01");
  expect(rows[0]).toMatchObject({
    finished: 1,
    total: 2,
    percent: 50,
    overdue: true,
  });
  expect(parentChoices(goals, goals[0], "Work")).toEqual([]);
  expect(parentChoices(goals, goals[1], "Work").map((g) => g.id)).toEqual([
    "a",
    "e",
  ]);
});

function mount() {
  const request = vi.fn(async (_, options) => ({
    ok: true,
    json: async () => ({
      id: "new",
      version: 1,
      status: "not_started",
      ...JSON.parse(options.body),
    }),
  }));
  vi.stubGlobal("fetch", request);
  render(
    <App
      user={{ id: "user", email: "test@example.org" }}
      data={{
        goals,
        areas: ["Work"],
        areaRecords: [{ id: "area", name: "Work" }],
      }}
    />,
  );
  fireEvent.click(screen.getByText("Goals"));
  return request;
}
test("creates a quarterly goal with a linked parent", async () => {
  const request = mount();
  fireEvent.click(screen.getByText("New goal"));
  const change = (name, value) =>
    fireEvent.change(screen.getByLabelText(name), { target: { value } });
  change("Goal period", "quarterly");
  change("Year", "2028");
  change("Quarter", "2");
  change("Parent goal (optional)", "a");
  change("Title", "Motion");
  fireEvent.click(screen.getByText("Save"));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(JSON.parse(request.mock.calls[0][1].body)).toMatchObject({
    parent_goal_id: "a",
    period_type: "quarterly",
    start_date: "2028-04-01",
    target_date: "2028-06-30",
    priority: "medium",
  });
  expect(screen.getByText("Motion")).toBeTruthy();
});

test("filters keep the correct goal index for updates", async () => {
  const request = mount();
  fireEvent.change(screen.getByLabelText("All periods"), {
    target: { value: "daily" },
  });
  fireEvent.click(screen.getByLabelText("Mark complete"));
  await waitFor(() => expect(request.mock.calls[0][0]).toBe("/api/goals/d"));
  expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({
    version: 1,
    status: "completed",
  });
});

test("add subgoal fills the parent, area and next smaller period", () => {
  mount();
  fireEvent.click(screen.getAllByText("Add subgoal")[0]);
  expect(screen.getByLabelText("Parent goal (optional)").value).toBe("a");
  expect(screen.getByLabelText("Area").value).toBe("Work");
  expect(screen.getByLabelText("Goal period").value).toBe("quarterly");
});
