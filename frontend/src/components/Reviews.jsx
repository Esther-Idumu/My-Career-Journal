import React, { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  Check,
  Copy,
  History,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { bounds, periods, label } from "../utils/goals.js";
import { fmt } from "../utils/dates.js";
import { limits } from "../utils/validation.js";
import "../styles/reviews.css";

const schedules = {
  daily: [1, "days"],
  weekly: [1, "weeks"],
  monthly: [1, "months"],
  quarterly: [3, "months"],
  yearly: [12, "months"],
};
const starters = [
  [
    "Weekly reflection",
    [
      "What did I accomplish?",
      "What challenged me?",
      "What will I focus on next?",
    ],
  ],
  [
    "Learning check-in",
    [
      "What did I practise?",
      "Where did I get stuck?",
      "How will I apply what I learned?",
    ],
  ],
  [
    "Career growth",
    [
      "Which contribution had the most impact?",
      "What feedback did I receive?",
      "Which skill will I develop next?",
    ],
  ],
  [
    "Project retrospective",
    [
      "What went well?",
      "What slowed the project down?",
      "What should I change next time?",
    ],
  ],
];
function periodFor(item) {
  if (!item.unit) return "weekly";
  return (
    Object.keys(schedules).find(
      (p) => schedules[p][0] === item.interval && schedules[p][1] === item.unit,
    ) || "custom"
  );
}
function frequency(item) {
  const period = periodFor(item);
  return period === "custom"
    ? "Every " + item.interval + " " + item.unit
    : label(period);
}
const shortDate = (day) =>
  fmt(day, { year: "numeric", month: "short", day: "numeric" });

export function ChecklistFields({ item, areas, area, today, checklists }) {
  const [period, choose] = useState(() => periodFor(item));
  const [day, setDay] = useState(
    item.day || bounds(today, period)?.[1] || today,
  );
  const [title, setTitle] = useState(item.title || "");
  const [questions, setQuestions] = useState(item.questions || starters[0][1]);
  const [dirty, markDirty] = useState(!!item.questions);
  const list = useRef(null);
  function update(next, focus) {
    markDirty(true);
    setQuestions(next);
    if (focus !== undefined)
      requestAnimationFrame(() =>
        list.current?.querySelectorAll("input")[focus]?.focus(),
      );
  }
  function move(index, step) {
    const next = [...questions];
    const other = index + step;
    [next[index], next[other]] = [next[other], next[index]];
    update(next, other);
  }
  const options = [
    ...starters,
    ...checklists
      .filter((c) => c.id !== item.id)
      .map((c) => [c.title, c.questions]),
    ["Start blank", [""]],
  ];
  function load(e) {
    const index = e.target.value;
    e.target.value = "";
    if (index === "") return;
    if (
      dirty &&
      questions.some((q) => q.trim()) &&
      !confirm(
        "Replace the questions in this draft? Saved reviews will stay unchanged.",
      )
    )
      return;
    const [name, prompts] = options[Number(index)];
    setQuestions(prompts);
    if (!title && index !== String(options.length - 1)) setTitle(name);
    markDirty(false);
  }
  return (
    <>
      <label className="wide">
        Checklist name
        <input
          required
          autoFocus
          name="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Weekly reflection"
        />
      </label>
      <label>
        Area
        <select name="area" defaultValue={item.area || area || areas[0]}>
          {areas.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
      </label>
      <label>
        Review period
        <select
          value={period}
          onChange={(e) => {
            const next = e.target.value;
            choose(next);
            if (next !== "custom") setDay(bounds(today, next)[1]);
          }}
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
            Repeat every
            <input
              required
              type="number"
              name="interval"
              min="1"
              max="365"
              defaultValue={item.interval || 2}
            />
          </label>
          <label>
            Interval unit
            <select name="unit" defaultValue={item.unit || "weeks"}>
              {["days", "weeks", "months"].map((unit) => (
                <option key={unit}>{unit}</option>
              ))}
            </select>
          </label>
        </>
      ) : (
        <>
          <input type="hidden" name="interval" value={schedules[period][0]} />
          <input type="hidden" name="unit" value={schedules[period][1]} />
        </>
      )}
      <label className="wide">
        {item.id ? "Next review" : "First review"}
        <input
          required
          type="date"
          min="0001-01-01"
          max="9999-12-31"
          name="day"
          value={day}
          onChange={(e) => setDay(e.target.value)}
        />
      </label>
      <div className="wide question-builder" ref={list}>
        <div className="question-tools">
          <strong>Questions · {questions.length}</strong>
          <select aria-label="Load questions" defaultValue="" onChange={load}>
            <option value="" disabled>
              Load questions
            </option>
            <optgroup label="Suggestions">
              {starters.map(([name], i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </optgroup>
            {options.length > starters.length + 1 && (
              <optgroup label="Saved checklists">
                {options.slice(starters.length, -1).map(([name], i) => (
                  <option key={i} value={i + starters.length}>
                    {name}
                  </option>
                ))}
              </optgroup>
            )}
            <option value={options.length - 1}>Start blank</option>
          </select>
        </div>
        {questions.map((q, i) => (
          <div className="question-line" key={i}>
            <span>{i + 1}</span>
            <input
              aria-label={"Question " + (i + 1)}
              name="questions"
              required
              value={q}
              placeholder="Write a question"
              onChange={(e) =>
                update(questions.map((v, k) => (k === i ? e.target.value : v)))
              }
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  if (questions.length < limits.questions)
                    update(
                      [
                        ...questions.slice(0, i + 1),
                        "",
                        ...questions.slice(i + 1),
                      ],
                      i + 1,
                    );
                }
              }}
            />
            <button
              type="button"
              disabled={!i}
              aria-label={"Move question " + (i + 1) + " up"}
              onClick={() => move(i, -1)}
            >
              <ArrowUp />
            </button>
            <button
              type="button"
              disabled={i === questions.length - 1}
              aria-label={"Move question " + (i + 1) + " down"}
              onClick={() => move(i, 1)}
            >
              <ArrowDown />
            </button>
            <button
              type="button"
              aria-label={"Remove question " + (i + 1)}
              onClick={() =>
                update(
                  questions.length === 1
                    ? [""]
                    : questions.filter((_, k) => k !== i),
                )
              }
            >
              <X />
            </button>
          </div>
        ))}
        <button
          type="button"
          className="outline"
          disabled={questions.length >= limits.questions}
          onClick={() => update([...questions, ""], questions.length)}
        >
          <Plus />
          Add question
        </button>
      </div>
    </>
  );
}

export function ReviewAnswers({ item, today }) {
  const [filled, setFilled] = useState(0);
  return (
    <>
      <div className="wide review-progress">
        <strong>{item.title}</strong>
        <span>
          {filled} of {item.questions.length} answered
        </span>
        <progress value={filled} max={item.questions.length} />
        {today < item.day && (
          <span>
            This extra review keeps your next date of {shortDate(item.day)}.
          </span>
        )}
      </div>
      {item.questions.map((q, i) => (
        <label className="wide" key={i}>
          {q}
          <textarea
            required
            rows="3"
            name={"answer" + i}
            onChange={(e) =>
              setFilled(
                Array.from(e.target.form.querySelectorAll("textarea")).filter(
                  (t) => t.value.trim(),
                ).length,
              )
            }
          />
        </label>
      ))}
    </>
  );
}

export default function Reviews({ items, today, colors, open, replace, busy }) {
  const ordered = [...items].sort((a, b) => a.day.localeCompare(b.day));
  const due = ordered.filter((c) => c.day <= today).length;
  return (
    <div className="review-list">
      <div className="review-strip">
        <CalendarDays />
        <strong>{due ? due + " due" : "All caught up"}</strong>
        <span>
          Use a checklist again anytime. Each review saves a separate set of
          answers.
        </span>
      </div>
      {ordered.map((c) => (
        <article className="review-card" key={c.id}>
          <section>
            <span className="areaTag" style={{ "--tag": colors[c.area] }}>
              <b />
              {c.area}
            </span>
            <span>{frequency(c)}</span>
            <div className="review-tools">
              <button
                title="Edit checklist"
                disabled={busy}
                onClick={() => open("Edit checklist", c.i)}
              >
                <Pencil />
              </button>
              <button
                title="Duplicate checklist"
                disabled={busy}
                onClick={() =>
                  open("Duplicate checklist", -1, {
                    title: (c.title + " (copy)").slice(0, 255),
                    area: c.area,
                    questions: c.questions,
                    interval: c.interval,
                    unit: c.unit,
                    day: c.day < today ? today : c.day,
                  })
                }
              >
                <Copy />
              </button>
              <button
                title="Delete checklist"
                disabled={busy}
                onClick={() =>
                  confirm("Delete " + c.title + " and its review history?") &&
                  replace(c.i, null)
                }
              >
                <Trash2 />
              </button>
            </div>
          </section>
          <h3>{c.title}</h3>
          <div className="review-actions">
            <span className={c.day <= today ? "review-due" : ""}>
              {c.day === today
                ? "Due today"
                : (c.day < today ? "Due " : "Next review · ") +
                  shortDate(c.day)}
            </span>
            <span>
              {c.questions.length}{" "}
              {c.questions.length === 1 ? "question" : "questions"}
            </span>
            <button
              className="primary"
              disabled={busy}
              onClick={() => open("Complete review", c.i)}
            >
              <Check />
              {c.history.length ? "Review again" : "Review now"}
            </button>
          </div>
          {!!c.history.length && (
            <details className="review-history">
              <summary>
                <History />
                Review history ({c.history.length})
              </summary>
              {c.history.map((h, k) => (
                <details key={h.id || k}>
                  <summary>
                    {shortDate(h.day)} · Review {c.history.length - k}
                  </summary>
                  {h.title && h.title !== c.title && <h4>{h.title}</h4>}
                  {h.answers.map(({ q, answer }, n) => (
                    <p key={n}>
                      <strong>{q}</strong>
                      <br />
                      {answer}
                    </p>
                  ))}
                </details>
              ))}
            </details>
          )}
        </article>
      ))}
    </div>
  );
}
