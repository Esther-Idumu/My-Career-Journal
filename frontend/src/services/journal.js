import { checkRateLimit } from "./rateLimit.js";

async function request(path, user, method = "GET", payload) {
  const response = await fetch("/api/" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-Journal": "1",
      ...(user && { "X-Account": String(user.id) }),
    },
    body: JSON.stringify(payload),
  });
  checkRateLimit(response);
  if (!response.ok) {
    let message = {
      401: "Session expired. Copy any draft, reload and sign in.",
      404: "This item is no longer available. Reload your journal.",
      409: "Conflicting changes. Copy your draft and reload.",
      413: "Too much data. Reduce the size and try again.",
      422: "Check the fields and try again.",
    }[response.status];
    if (response.status === 422 && response.json) {
      const issue = await response.json().catch(() => null);
      if (issue?.field) message = "Check " + issue.field.replaceAll("_", " ") + " and try again.";
    }
    throw Object.assign(new Error(message || "Unable to reach your journal. Please try again."), { status: response.status });
  }
  if (response.status !== 204) return response.json();
}

export const currentUser = () => request("me");

function preferences(row) {
  return {
    preferenceVersion: row.version,
    dark: row.theme_mode === "dark",
    color: row.accent_color,
    palette: row.calendar_palette,
    scene: row.calendar_scene,
    recentColors: row.recent_colors,
  };
}

export async function saveTheme(user, j, theme) {
  const result = await request("preferences", user, "PATCH", {
    version: j.preferenceVersion,
    theme_mode: theme.dark ? "dark" : "light",
    accent_color: theme.color !== j.color ? theme.color : undefined,
    calendar_palette: theme.palette,
    calendar_scene: theme.scene,
  });
  return { ...j, ...preferences(result) };
}

function areas(records) {
  return {
    areaRecords: records,
    areas: records.map(a => a.name),
    areaColors: Object.fromEntries(records.map(a => [a.name, a.color])),
  };
}

export function areaId(j, name) {
  return j.areaRecords.find(a => a.name === name).id;
}

const groups = ["entries", "goals", "reviews"];

export async function saveArea(user, j, original, { name, color, deleting }) {
  const records = j.areaRecords;
  const old = records.find(a => a.name === original);
  let updated;
  if (deleting) {
    const query = new URLSearchParams({ version: old.version });
    if (name) query.set("move_to", areaId(j, name));
    await request("areas/" + old.id + "?" + query, user, "DELETE");
    updated = records.filter(a => a !== old);
  } else if (old) {
    const row = await request("areas/" + old.id, user, "PATCH", { version: old.version, name, color });
    updated = records.map(a => a === old ? row : a);
  } else {
    updated = [...records, await request("areas", user, "POST", { name, color })];
  }
  const result = { ...j, ...areas(updated) };
  if (old && name !== original) {
    for (const key of groups) {
      result[key] = j[key].map(item => item.area === original
        ? { ...item, area: name, version: item.version + Number(deleting) }
        : item);
    }
  }
  return result;
}

function fromRow(key, row, names) {
  const common = { id: row.id, version: row.version, title: row.title, area: names.get(row.area_id) };
  if (key === "entries") return { ...common, day: row.entry_date, notes: row.description, next: row.next_steps };
  if (key === "goals") return { ...common, day: row.target_date, start: row.start_date, period: row.period_type, priority: row.priority, parent: row.parent_goal_id, status: row.status, notes: row.description, done: row.status === "completed" };
  return {
    ...common, day: row.next_review_date, interval: row.interval_value,
    unit: row.interval_unit, questions: row.questions,
    history: row.history.map(s => ({
      id: s.id, title: s.checklist_title, day: s.submitted_date,
      answers: s.answers.map(a => ({ q: a.question_snapshot, answer: a.answer })),
    })),
  };
}

async function entries(user) {
  const rows = [];
  for (let page = 1; ; page++) {
    const batch = await request("entries?limit=200&page=" + page, user);
    rows.push(...batch);
    if (batch.length < 200) return rows.reverse();
  }
}

export async function loadResources(user) {
  const [records, prefs, ...lists] = await Promise.all([
    request("areas", user), request("preferences", user), entries(user),
    request("goals", user), request("reviews", user),
  ]);
  const names = new Map(records.map(a => [a.id, a.name]));
  const data = { ...areas(records), ...preferences(prefs) };
  groups.forEach((key, i) => {
    data[key] = lists[i].map(row => fromRow(key, row, names));
  });
  return data;
}

function fields(j, key, old, value) {
  if (key==="goals" && old && !value.title) return {version:old.version,status:value.done?"completed":"not_started"};
  const common = { title: value.title, area_id: areaId(j, value.area), version: old?.version };
  if (key === "entries") return { ...common, entry_date: value.day, description: value.notes, next_steps: value.next };
  if (key === "goals") {
    return { ...common, target_date: value.day, start_date: value.start||null, period_type:value.period, priority:value.priority, parent_goal_id:value.parent||null, status:value.status, description: value.notes };
  }
  return { ...common, questions: value.questions, interval_value: value.interval,
    interval_unit: value.unit, next_review_date: value.day };
}

export async function saveItem(user, j, key, index, value, submission) {
  const list = j[key];
  const old = list[index];
  const path = old ? key + "/" + old.id : key;
  if (!value) {
    await request(path + "?version=" + old.version, user, "DELETE");
    const remaining = list.filter(item => item !== old);
    if(key==="goals") return {...j, goals: remaining.map(g=>g.parent===old.id?{...g,parent:null,version:g.version+1}:g)};
    return { ...j, [key]: remaining };
  }
  const row = submission
    ? await request(path + "/submissions", user, "POST", { version: old.version, ...submission })
    : await request(path, user, old ? "PATCH" : "POST", fields(j, key, old, value));
  const item = fromRow(key, row, new Map(j.areaRecords.map(a => [a.id, a.name])));
  return { ...j, [key]: old ? list.map(x => x === old ? item : x) : [...list, item] };
}

export async function downloadReport(user, params) {
  const response = await fetch("/api/reports/pdf?" + new URLSearchParams(params), {
    headers: { "X-Account": String(user.id) },
  });
  checkRateLimit(response);
  if (response.status === 413) throw Error("Report too large. Choose a smaller date range or area.");
  if (!response.ok || !response.headers.get("content-type")?.startsWith("application/pdf"))
    throw Error("Unable to export this report. Check your dates and reload if needed.");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(await response.blob());
  link.download = "journal-" + params.start + "-" + params.end + ".pdf";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
