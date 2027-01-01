import React, { useState } from "react";
import {
  bounds,
  label,
  parentChoices,
  periods,
  priorities,
} from "../utils/goals.js";
import { fmt } from "../utils/dates.js";

export default function GoalFields({ item, initialArea, areas, goals, today }) {
  const [area, setArea] = useState(item.area || initialArea || areas[0]);
  const [period, setPeriod] = useState(item.period || "monthly");
  const [anchor, setAnchor] = useState(item.start || item.day || today);
  const [year, setYear] = useState(anchor.slice(0, 4));
  const [quarter, setQuarter] = useState(
    Math.ceil(Number(anchor.slice(5, 7)) / 3),
  );
  const [parent, setParent] = useState(item.parent || "");
  const children = item.id ? goals.filter((g) => g.parent === item.id) : [];
  const automatic = children.some((g) => g.status !== "cancelled");
  const yearly = period === "yearly",
    quarterly = period === "quarterly";
  const date =
    yearly || quarterly
      ? year +
        "-" +
        String(quarterly ? 3 * quarter - 2 : 1).padStart(2, "0") +
        "-01"
      : anchor;
  const range = bounds(date, period);
  const display = (s) =>
    fmt(s, { year: "numeric", month: "short", day: "numeric" });
  return (
    <>
      <label>
        Area
        <select
          name="area"
          value={area}
          onChange={(e) => {
            setArea(e.target.value);
            setParent("");
          }}
        >
          {(children.length ? [item.area] : areas).map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
      </label>
      <label>
        Goal period
        <select
          name="period"
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
        >
          {periods.map((p) => (
            <option key={p} value={p}>
              {label(p)}
            </option>
          ))}
        </select>
      </label>
      {period === "custom" ? (
        <>
          <label>
            Start date (optional)
            <input name="start" type="date" defaultValue={item.start || ""} />
          </label>
          <label>
            Target date
            <input
              name="day"
              type="date"
              required
              defaultValue={item.day || today}
            />
          </label>
        </>
      ) : (
        <>
          {yearly || quarterly ? (
            <label className={yearly ? "wide" : ""}>
              Year
              <input
                type="number"
                min="1000"
                max="9999"
                required
                value={year}
                onChange={(e) => setYear(e.target.value)}
              />
            </label>
          ) : (
            <label className="wide">
              {period === "monthly"
                ? "Month"
                : period === "weekly"
                  ? "Choose a day in the week"
                  : "Date"}
              <input
                required
                type={period === "monthly" ? "month" : "date"}
                value={period === "monthly" ? anchor.slice(0, 7) : anchor}
                onChange={(e) =>
                  setAnchor(
                    e.target.value &&
                      e.target.value + (period === "monthly" ? "-01" : ""),
                  )
                }
              />
            </label>
          )}
          {quarterly && (
            <label>
              Quarter
              <select
                value={quarter}
                onChange={(e) => setQuarter(Number(e.target.value))}
              >
                {["Jan – Mar", "Apr – Jun", "Jul – Sep", "Oct – Dec"].map(
                  (s, i) => (
                    <option key={s} value={i + 1}>
                      Q{i + 1} · {s}
                    </option>
                  ),
                )}
              </select>
            </label>
          )}
          <input type="hidden" name="start" value={range?.[0] || ""} />
          <input type="hidden" name="day" value={range?.[1] || ""} />
          <output className="wide goal-range">
            {range
              ? [...new Set(range)].map(display).join(" – ")
              : "Choose a valid period"}
          </output>
        </>
      )}
      <label>
        Priority
        <select name="priority" defaultValue={item.priority || "medium"}>
          {priorities.map((p) => (
            <option key={p} value={p}>
              {label(p)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Status
        <select
          name="status"
          defaultValue={
            automatic && !["paused", "cancelled"].includes(item.status)
              ? "not_started"
              : item.status || "not_started"
          }
        >
          {(automatic
            ? ["not_started", "paused", "cancelled"]
            : ["not_started", "in_progress", "completed", "paused", "cancelled"]
          ).map((s) => (
            <option key={s} value={s}>
              {automatic && s === "not_started" ? "Automatic" : label(s)}
            </option>
          ))}
        </select>
      </label>
      <label className="wide">
        Parent goal (optional)
        <select
          name="parent"
          value={parent}
          onChange={(e) => setParent(e.target.value)}
        >
          <option value="">Independent goal</option>
          {parentChoices(goals, item, area).map((g) => (
            <option key={g.id} value={g.id}>
              {g.title} · {g.day}
            </option>
          ))}
        </select>
      </label>
      {children.length > 0 && (
        <p className="wide">
          Progress follows active subgoals. Move them first to change this
          goal’s area.
        </p>
      )}
    </>
  );
}
