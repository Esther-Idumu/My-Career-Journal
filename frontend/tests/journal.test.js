import { afterEach, expect, test, vi } from "vitest";
import { loadResources, saveItem } from "../src/services/journal.js";

afterEach(() => vi.unstubAllGlobals());

const user = { id: "owner" };
const entry = {
  id: "entry", version: 4, area_id: "work", title: "Progress",
  entry_date: "2026-12-28", description: "Notes", next_steps: "Release",
};

test("loads every page and saves only the selected entry with its version", async () => {
  const responses = {
    areas: [{ id: "work", name: "Work", color: "#111111" }],
    preferences: { version: 1, theme_mode: "dark", recent_colors: ["#123456"] },
    goals: [],
    reviews: [],
    "entries?limit=200&page=1": Array.from({ length: 200 }, (_, i) => ({ ...entry, id: String(i) })),
    "entries?limit=200&page=2": [entry],
    "entries/entry": { ...entry, version: 5, description: "Edited" },
  };
  const request = vi.fn(async path => ({ ok: true, json: async () => responses[path.slice(5)] }));
  vi.stubGlobal("fetch", request);
  const j = await loadResources(user);
  expect(j.entries).toHaveLength(201);
  expect(j.entries[0].area).toBe("Work");
  expect(j.recentColors).toEqual(["#123456"]);
  const updated = await saveItem(user, j, "entries", 0, { ...j.entries[0], notes: "Edited" });
  const [path, options] = request.mock.calls.at(-1);
  expect(path).toBe("/api/entries/entry");
  expect(options.method).toBe("PATCH");
  expect(options.headers["X-Account"]).toBe(user.id);
  expect(JSON.parse(options.body)).toEqual({
    title: "Progress", area_id: "work", version: 4, entry_date: entry.entry_date,
    description: "Edited", next_steps: "Release",
  });
  expect(updated.entries[0].version).toBe(5);
  expect(updated.entries[1]).toBe(j.entries[1]);
});

test("a stale update keeps the original record available", async () => {
  vi.stubGlobal("fetch", async () => ({ ok: false, status: 409 }));
  const j = { entries: [entry] };
  await expect(saveItem(user, j, "entries", 0, null)).rejects.toThrow(/reload/);
  expect(j.entries).toEqual([entry]);
});

test("journal and PDF requests report the server retry time", async () => {
  const { currentUser, downloadReport } = await import("../src/services/journal.js");
  vi.stubGlobal("fetch", async () => ({
    ok: false, status: 429, headers: new Headers({ "Retry-After": "15" }),
  }));
  await expect(currentUser()).rejects.toMatchObject({status:429});
  await expect(downloadReport(user, {})).rejects.toThrow("15 seconds");
});
