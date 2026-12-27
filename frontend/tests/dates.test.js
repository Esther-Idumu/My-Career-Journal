import { expect, test } from "vitest";
import { relativeDate, shift } from "../src/utils/dates.js";

test.each([
  [6, "6 days"],
  [7, "1 week"],
  [13, "1 week"],
  [14, "2 weeks"],
  [28, "4 weeks"],
  [29, "4 weeks"],
  [30, "1 month"],
  [60, "2 months"],
  [364, "12 months"],
  [365, "1 year"],
  [730, "2 years"],
])("formats dates %i days away in both directions", (days, label) => {
  const today = "2026-12-27";
  expect(relativeDate(shift(today, -days), today)).toBe(label + " ago");
  expect(relativeDate(shift(today, days), today)).toBe("In " + label);
});
