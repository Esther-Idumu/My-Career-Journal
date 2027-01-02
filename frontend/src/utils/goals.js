import { validDay } from "./validation.js";
export const periods = [
  "daily",
  "weekly",
  "monthly",
  "quarterly",
  "yearly",
  "custom",
];
export const priorities = ["high", "medium", "low"];
export const label = (s) =>
  s[0].toUpperCase() + s.slice(1).replaceAll("_", " ");

export function bounds(anchor, period) {
  if (!validDay(anchor)) return null;
  const d = new Date(anchor + "T00:00:00Z");
  const iso = () => d.toISOString().slice(0, 10);
  if (period === "daily") return [anchor, anchor];
  if (period === "weekly") {
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    const first = iso();
    d.setUTCDate(d.getUTCDate() + 6);
    return validDay(iso()) ? [first, iso()] : null;
  }
  const n = { monthly: 1, quarterly: 3, yearly: 12 }[period];
  if (!n) return null;
  d.setUTCMonth(Math.floor(d.getUTCMonth() / n) * n, 1);
  const first = iso();
  d.setUTCMonth(d.getUTCMonth() + n, 0);
  return [first, iso()];
}

export function goalTree(goals, today) {
  const nodes = new Map(goals.map((g) => [g.id, { ...g, children: [] }]));
  const roots = [];
  for (const goal of nodes.values()) {
    const parent = nodes.get(goal.parent);
    (parent ? parent.children : roots).push(goal);
  }
  const rows = [],
    stack = roots.reverse().map((g) => [g, 0]);
  while (stack.length) {
    const [g, depth] = stack.pop();
    g.depth = depth;
    rows.push(g);
    for (let i = g.children.length - 1; i >= 0; i--)
      stack.push([g.children[i], depth + 1]);
  }
  for (let i = rows.length - 1; i >= 0; i--) {
    const g = rows[i];
    const active = g.children.filter((c) => c.state !== "cancelled");
    g.automatic = active.length > 0;
    g.total = g.automatic ? active.reduce((n, c) => n + c.total, 0) : 1;
    g.finished = g.automatic
      ? active.reduce((n, c) => n + c.finished, 0)
      : Number(!!g.done);
    g.percent = Math.floor((100 * g.finished) / g.total);
    g.state = g.status || (g.done ? "completed" : "not_started");
    if (g.automatic && !["paused", "cancelled"].includes(g.state))
      g.state =
        g.finished === g.total
          ? "completed"
          : g.finished || g.state === "in_progress"
            ? "in_progress"
            : "not_started";
    g.overdue =
      g.day < today && ["not_started", "in_progress"].includes(g.state);
  }
  return rows;
}

export function parentChoices(goals, item, area) {
  const excluded = new Set(item.id ? [item.id] : []);
  return goalTree(goals, "").filter((g) => {
    if (excluded.has(g.parent)) excluded.add(g.id);
    return g.area === area && !excluded.has(g.id);
  });
}

export function subgoalSeed(goal) {
  const smaller = {
    yearly: "quarterly",
    quarterly: "monthly",
    monthly: "weekly",
    weekly: "daily",
    daily: "daily",
  };
  return {
    parent: goal.id,
    area: goal.area,
    period: smaller[goal.period] || "custom",
    start: goal.start || goal.day,
    day: goal.day,
  };
}
