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

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});
const click = (name) => fireEvent.click(screen.getByRole("button", { name }));
function mount(goals = []) {
  const request = vi.fn(async (path, options) => ({
    ok: true,
    json: async () => ({
      id: "step",
      title: "Sketch",
      area_id: "work",
      target_date: "2028-01-01",
      parent_goal_id: goals.find(g => g.id === path.split("/").pop())?.parent,
      ...JSON.parse(options.body),
      version: 2,
    }),
  }));
  vi.stubGlobal("fetch", request);
  render(
    <App
      user={{ id: "user", email: "demo@example.org" }}
      data={{
        goals: goals.map((g) => ({
          area: "Work",
          day: "2028-01-01",
          version: 1,
          period: "monthly",
          done: false,
          ...g,
        })),
        areas: ["Work"],
        areaRecords: [{ id: "work", name: "Work" }],
      }}
    />,
  );
  click("Roadmaps");
  return request;
}
test("sample progress follows the checklist across views without writing to the API", () => {
  const request = mount();
  expect(screen.getByText("4 of 17 tasks")).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Space the in-between frames"));
  click("List");
  expect(screen.getByText("5 of 17 tasks")).toBeTruthy();
  expect(screen.getByLabelText("Space the in-between frames").checked).toBe(
    true,
  );
  click("Map");
  click(/Character design/);
  expect(screen.getByLabelText("Explore three silhouettes")).toBeTruthy();
  expect(request).not.toHaveBeenCalled();
});
test("deep goals update the correct leaf and exclude cancelled branches", async () => {
  const request = mount([
    { id: "root", title: "Portfolio" },
    { id: "stop", title: "Study", parent: "root" },
    { id: "branch", title: "Drawing", parent: "stop" },
    { id: "hidden", title: "Cancelled", parent: "root", status: "cancelled" },
    { id: "step", title: "Sketch", parent: "branch" },
  ]);
  expect(screen.getByText("0 of 1 tasks")).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Sketch"));
  await screen.findByText("Roadmap complete");
  expect(request.mock.calls[0][0]).toBe("/api/goals/step");
  expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({
    version: 1,
    status: "completed",
  });
  click("Goals");
  expect(screen.getByLabelText("Portfolio progress").value).toBe(1);
});
test("choosing a different roadmap seeds the right parent for milestones", () => {
  mount([
    { id: "a", title: "First" },
    { id: "b", title: "Second" },
  ]);
  fireEvent.change(screen.getByLabelText("Roadmap goal"), {
    target: { value: "b" },
  });
  click("Add milestone");
  expect(screen.getByLabelText("Parent goal (optional)").value).toBe("b");
  expect(screen.getByLabelText("Goal period").value).toBe("weekly");
});
test("new root created from the sample becomes the selected roadmap", async () => {
  const request = mount();
  click("New goal");
  fireEvent.change(screen.getByLabelText("Title"), {
    target: { value: "Learn guitar" },
  });
  click("Save");
  await waitFor(() =>
    expect(screen.getByRole("heading", { name: "Learn guitar" })).toBeTruthy(),
  );
  expect(request.mock.calls[0][0]).toBe("/api/goals");
  expect(screen.getByLabelText("Roadmap goal").value).toBe("step");
});
