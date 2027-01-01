import React, { useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronRight,
  CalendarDays,
  CornerDownRight,
} from "lucide-react";
import { goalTree, label, periods, priorities } from "../utils/goals.js";
import { fmt } from "../utils/dates.js";
import "../styles/goals.css";

function short(s) {
  return fmt(s, { month: "short", day: "numeric", year: "numeric" });
}

export default function Goals({ items, colors, today, open, replace, busy }) {
  const [period, setPeriod] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [date, setDate] = useState("");
  const [folded, fold] = useState([]);
  const rows = goalTree(items, today);
  const filtering = period || status || priority || date;
  const lookup = new Map(rows.map((g) => [g.id, g]));
  const hidden = new Set();
  const visible = rows.filter((g) => {
    if (!filtering) {
      if (hidden.has(g.parent)) {
        hidden.add(g.id);
        return false;
      }
      if (folded.includes(g.id)) hidden.add(g.id);
      return true;
    }
    return (
      (!period || period === g.period) &&
      (!priority || priority === g.priority) &&
      (!status || (status === "overdue" ? g.overdue : g.state === status)) &&
      (!date || ((g.start || g.day) <= date && date <= g.day))
    );
  });
  const stats = [
    ["Total", rows.length],
    [
      "Active",
      rows.filter(
        (g) => !g.overdue && ["not_started", "in_progress"].includes(g.state),
      ).length,
    ],
    ["Completed", rows.filter((g) => g.state === "completed").length],
    ["Overdue", rows.filter((g) => g.overdue).length],
  ];
  function filter(name, value, change, options) {
    return (
      <select
        aria-label={name}
        value={value}
        onChange={(e) => change(e.target.value)}
      >
        <option value="">{name}</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {label(o)}
          </option>
        ))}
      </select>
    );
  }
  return (
    <div className="goal-board">
      <div className="goal-stats">
        {stats.map(([name, count]) => (
          <div key={name}>
            {name}
            <strong>{count}</strong>
          </div>
        ))}
      </div>
      <div className="goal-filters">
        {filter("All periods", period, setPeriod, periods)}
        {filter("All statuses", status, setStatus, [
          "not_started",
          "in_progress",
          "completed",
          "paused",
          "cancelled",
          "overdue",
        ])}
        {filter("All priorities", priority, setPriority, priorities)}
        <input
          type="date"
          aria-label="Goals covering date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>
      {filtering && (
        <button
          onClick={() => {
            setPeriod("");
            setStatus("");
            setPriority("");
            setDate("");
          }}
        >
          Clear filters
        </button>
      )}
      {!visible.length && <p>No goals match these filters.</p>}
      {visible.map((g) => {
        const collapsed = folded.includes(g.id);
        const parent = lookup.get(g.parent);
        return (
          <article
            key={g.id}
            className="goal-box"
            style={{ "--depth": filtering ? 0 : Math.min(g.depth, 4) }}
          >
            <section>
              <span className="areaTag" style={{ "--tag": colors[g.area] }}>
                <b />
                {g.area}
              </span>
              <span>
                {label(g.period || "custom")} · {label(g.priority || "medium")}{" "}
                priority
              </span>
              <div className="goal-tools">
                <button
                  title="Edit goal"
                  disabled={busy}
                  onClick={() => open("Edit goal", g.i)}
                >
                  <Pencil />
                </button>
                <button
                  title="Delete goal"
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm(
                        "Delete " +
                          g.title +
                          "?" +
                          (g.children.length
                            ? " Its subgoals will become independent."
                            : ""),
                      )
                    )
                      replace(g.i, null);
                  }}
                >
                  <Trash2 />
                </button>
              </div>
            </section>
            {parent && (
              <div className="goal-parent">
                <CornerDownRight />
                {parent.title}
              </div>
            )}
            <h3>{g.title}</h3>
            {g.notes && <p>{g.notes}</p>}
            <div className="goal-meta">
              <CalendarDays />
              {g.start && g.start !== g.day ? short(g.start) + " – " : ""}
              {short(g.day)}
              <span className={g.overdue ? "late" : ""}>
                {g.overdue ? "Overdue" : label(g.state)}
              </span>
            </div>
            {g.automatic ? (
              <div className="goal-progress">
                <progress
                  aria-label={g.title + " progress"}
                  value={g.finished}
                  max={g.total}
                />
                {g.percent}% · {g.finished}/{g.total} complete
              </div>
            ) : (
              <label className="row">
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={!!g.done}
                  onChange={() => replace(g.i, { done: !g.done })}
                />
                {g.done ? "Completed" : "Mark complete"}
              </label>
            )}
            <div className="goal-actions">
              {!!g.children.length && !filtering && (
                <button
                  aria-expanded={!collapsed}
                  onClick={() =>
                    fold(
                      collapsed
                        ? folded.filter((x) => x !== g.id)
                        : [...folded, g.id],
                    )
                  }
                >
                  {collapsed ? <ChevronRight /> : <ChevronDown />}
                  {g.children.length}{" "}
                  {g.children.length === 1 ? "subgoal" : "subgoals"}
                </button>
              )}
              <button
                disabled={busy}
                onClick={() => {
                  const smaller = {
                    yearly: "quarterly",
                    quarterly: "monthly",
                    monthly: "weekly",
                    weekly: "daily",
                    daily: "daily",
                  };
                  open("New subgoal", -1, {
                    parent: g.id,
                    area: g.area,
                    period: smaller[g.period] || "custom",
                    start: g.start || g.day,
                    day: g.day,
                  });
                }}
              >
                <Plus />
                Add subgoal
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
