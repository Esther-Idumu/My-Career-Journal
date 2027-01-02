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
function mount() {
  const review = {
    id: "review",
    title: "Focus",
    version: 1,
    area: "Work",
    day: "2028-03-31",
    interval: 3,
    unit: "months",
    questions: ["Why?"],
    history: [],
  };
  const request = vi.fn(async (path, options) => ({
    ok: true,
    json: async () => ({
      id: "review",
      title: "Focus",
      area_id: "work",
      version: 2,
      next_review_date: review.day,
      interval_unit: "months",
      interval_value: 3,
      questions: review.questions,
      history: [
        {
          id: "one",
          submitted_date: "2027-01-01",
          checklist_title: "Focus",
          answers: [{ question_snapshot: "Why?", answer: "Example" }],
        },
      ],
      ...JSON.parse(options.body),
    }),
  }));
  vi.stubGlobal("fetch", request);
  render(
    <App
      user={{ id: "user", email: "demo@example.org" }}
      data={{
        areas: ["Work"],
        areaRecords: [{ id: "work", name: "Work" }],
        reviews: [review],
      }}
    />,
  );
  click("Reviews");
  return request;
}
test("build a quarterly checklist from editable suggestions", async () => {
  const request = mount();
  click("New checklist");
  const period = screen.getByLabelText("Review period");
  expect(Array.from(period.options, (o) => o.text)).toEqual([
    "Daily",
    "Weekly",
    "Monthly",
    "Quarterly",
    "Yearly",
    "Custom",
  ]);
  fireEvent.change(period, { target: { value: "quarterly" } });
  fireEvent.change(screen.getByLabelText("Load questions"), {
    target: { value: "1" },
  });
  click("Move question 2 up");
  click("Remove question 3");
  click("Save checklist");
  await waitFor(() => expect(request).toHaveBeenCalled());
  expect(JSON.parse(request.mock.calls[0][1].body)).toMatchObject({
    title: "Learning check-in",
    interval_value: 3,
    interval_unit: "months",
    questions: ["Where did I get stuck?", "What did I practise?"],
  });
});
test("repeat with fresh answers and duplicate only the prompts", async () => {
  mount();
  click("Review now");
  fireEvent.change(screen.getByLabelText("Why?"), {
    target: { value: "Example" },
  });
  click("Save review");
  await screen.findByText("Review again");
  click("Review again");
  expect(screen.getByLabelText("Why?").value).toBe("");
  fireEvent.click(screen.getByTitle("Close"));
  fireEvent.click(screen.getByTitle("Duplicate checklist"));
  expect(screen.getByLabelText("Checklist name").value).toBe("Focus (copy)");
  expect(screen.getByLabelText("Question 1").value).toBe("Why?");
  expect(screen.getByLabelText("Review period").value).toBe("quarterly");
});
