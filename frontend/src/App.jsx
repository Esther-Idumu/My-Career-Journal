import MobileNavigation, { useMobile } from "./components/MobileNavigation.jsx";
import AreaEditor, {
  areaColors,
  keepAreaColors,
} from "./components/AreaEditor.jsx";
import Sidebar, { pages } from "./components/Sidebar.jsx";
import Calendar from "./components/Calendar.jsx";
import Appearance from "./components/Appearance.jsx";
import {
  themeStyle,
  rememberTheme,
  restoreColors,
  savedJournal,
  navy,
  recentColors,
} from "./utils/theme.js";
import React, { useState, useEffect } from "react";
import useToday from "./hooks/useToday.js";
import { shift, fmt } from "./utils/dates.js";
import {
  NotebookPen,
  Target,
  ListChecks,
  Plus,
  Download,
  Search,
  X,
  Pencil,
  Trash2,
  ArrowRight,
} from "lucide-react";

const initial = {
  version: 0,
  areas: ["Work", "Personal projects", "Learning", "Creative"],
  entries: [],
  goals: [],
  reviews: [],
  dark: false,
  color: navy,
  scene: "Desk",
  palette: "Peach",
  recentColors: [],
};
const names = ["entry", "entry", "goal", "checklist"];
const lists = ["entries", "entries", "goals", "reviews"];
const suggestions = [
  "What did I accomplish?",
  "What challenged me?",
  "What did I learn?",
  "What will I focus on next?",
];
function loadJournal(data) {
  if (!data) return initial;
  const legacy = !data.recentColors;
  const original =
    legacy &&
    (!data.scene || (data.scene === "Sunset" && data.palette === "Peach"));
  return {
    ...initial,
    ...data,
    scene: original ? "Desk" : data.scene || "Desk",
    color: legacy && data.color === "#ef683e" ? navy : data.color,
  };
}

export default function App({ data, user }) {
  const sidebarKey = "collapsed-" + user.id;
  const [collapsed, collapse] = useState(
    () => localStorage.getItem(sidebarKey) === "yes",
  );
  function toggle() {
    localStorage.setItem(sidebarKey, collapsed ? "no" : "yes");
    collapse(!collapsed);
  }
  const today = useToday();
  const [selected, select] = useState(null);
  const day = selected ?? today;
  const pick = (value) => select(value === today ? null : value);
  const [j, set] = useState(() => {
      const journal = loadJournal(restoreColors(data, user.id));
      return { ...journal, areaColors: areaColors(journal, user.id) };
    }),
    [page, go] = useState(0),
    [area, filter] = useState("");
  const [modal, show] = useState(""),
    [editing, edit] = useState(-1),
    [query, search] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const index = modal ? editing : -1,
    key = lists[page],
    list = j[key],
    item = list[index] || {},
    entry = page < 2;
  const visible = list
    .map((v, i) => ({ ...v, i }))
    .filter(
      (v) =>
        (!area || area === v.area) &&
        (page !== 0 || v.day === day) &&
        (page !== 1 ||
          [v.title, v.notes, v.next, v.area, v.day]
            .join(" ")
            .toLowerCase()
            .includes(query.toLowerCase())),
    );
  if (entry) visible.sort((a, b) => b.day.localeCompare(a.day) || b.i - a.i);
  const [draft, preview] = useState({});
  const appearance = modal === "Appearance" || modal === "Artwork";
  const theme = appearance ? { ...j, ...draft } : j;
  useEffect(() => rememberTheme(j), [j.color, j.dark]);

  const [editingArea, manage] = useState("");
  const areaModal = modal === "New area" || modal === "Edit area";
  function open(type, i = -1) {
    preview({});
    edit(i);
    show(type);
    fail("");
  }
  async function save(change, after) {
    wait(true);
    fail("");
    try {
      const r = await fetch("/api/journal", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-Journal": "1",
          "X-Account": String(user.id),
        },
        body: JSON.stringify({ ...j, ...change }),
      });
      if (r.status === 401)
        throw Error("Session expired. Copy any draft, reload and sign in.");
      if (!r.ok)
        throw Error(
          r.status === 409
            ? "Changed in another tab. Copy your draft and reload."
            : "We couldn't save your changes. Please try again.",
        );
      set(
        savedJournal(
          keepAreaColors(
            await r.json(),
            change.areaColors ?? j.areaColors,
            user.id,
          ),
          change.recentColors ?? j.recentColors,
          user.id,
        ),
      );
      show("");
      after?.();
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  function replace(i, v, after) {
    save(
      { [key]: i < 0 ? [...list, v] : list.map((x, k) => (k === i ? v : x)) },
      after,
    );
  }
  function submit(e) {
    e.preventDefault();
    const f = new FormData(e.target),
      v = Object.fromEntries(f);
    for (const k in v) v[k] = v[k].trim();
    if (modal === "Export PDF") {
      if (
        !j.entries.some(
          (x) =>
            x.day >= v.start &&
            x.day <= v.end &&
            (!v.area || x.area === v.area),
        )
      )
        return fail("No entries in that date range and area.");
      location.href = "/api/report?" + new URLSearchParams(v);
      show("");
      return;
    }
    if (appearance)
      return save({
        ...draft,
        recentColors: recentColors(theme.color, j.color, j.recentColors),
      });
    if (modal === "Complete review") {
      const answers = item.questions.map((q, i) => ({
        q,
        answer: v["answer" + i],
      }));
      if (answers.some((x) => !x.answer)) return fail("Answer each question.");
      return replace(index, {
        ...item,
        history: [{ day: today, answers }, ...item.history],
        day: shift(today, item.interval, item.unit),
      });
    }
    if (!v.title || (entry && !v.notes))
      return fail("Fill in the required fields.");
    if (page === 3) {
      v.questions = v.questions
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean);
      if (!v.questions.length) return fail("Add at least one question.");
      v.interval = Number(v.interval);
      v.history = item.history || [];
    }
    replace(index, { ...item, ...v }, () => {
      if (entry) pick(v.day);
      if (area) filter(v.area);
      search("");
    });
  }
  const areaField = (all = false) => (
    <label>
      Area
      <select
        name="area"
        defaultValue={all ? area : item.area || area || j.areas[0]}
      >
        {all && <option value="">All areas</option>}
        {j.areas.map((a) => (
          <option key={a}>{a}</option>
        ))}
      </select>
    </label>
  );
  const dateField = (label, name, value) => (
    <label>
      {label}
      <input required type="date" name={name} defaultValue={value} />
    </label>
  );
  const editor = (
    <>
      {areaField()}
      {dateField(
        entry ? "Date" : page === 2 ? "Target date" : "Next review",
        "day",
        item.day || (entry ? day : today),
      )}
      <label className="wide">
        Title
        <input
          autoFocus
          required
          name="title"
          defaultValue={item.title}
          placeholder={
            entry
              ? "What did you work on?"
              : page === 2
                ? "What do you want to achieve?"
                : "Weekly reflection"
          }
        />
      </label>
      {page === 3 ? (
        <>
          <label>
            Repeat every
            <input
              name="interval"
              type="number"
              min="1"
              max="365"
              required
              defaultValue={item.interval || 1}
            />
          </label>
          <label>
            Interval
            <select name="unit" defaultValue={item.unit || "weeks"}>
              {["days", "weeks", "months"].map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </label>
          <label className="wide">
            Questions · one per line
            <textarea
              rows="6"
              required
              name="questions"
              defaultValue={(item.questions || suggestions).join("\n")}
            />
          </label>
        </>
      ) : (
        <>
          <label className="wide">
            {entry ? "Work and accomplishments" : "Plan and progress"}
            <textarea
              required={entry}
              rows="5"
              name="notes"
              placeholder="Add details, outcomes or challenges…"
              defaultValue={item.notes}
            />
          </label>
          {entry && (
            <label className="wide">
              Next steps (optional)
              <textarea name="next" defaultValue={item.next} />
            </label>
          )}
        </>
      )}
    </>
  );
  const mobile = useMobile();
  const navigation = {
    page,
    go,
    open,
    area,
    filter,
    user,
    fail,
    areas: j.areas,
    areaColors: j.areaColors,
    manage: (name) => {
      manage(name);
      open("Edit area");
    },
  };
  const add = () => open(j.areas.length ? "New " + names[page] : "New area");
  return (
    <div
      className={
        "app workspace " +
        (collapsed ? "collapsed " : "") +
        (theme.dark ? "dark" : "")
      }
      style={themeStyle(theme)}
    >
      {!mobile && (
        <Sidebar {...navigation} collapsed={collapsed} toggle={toggle} />
      )}
      <main>
        <header>
          {mobile && <MobileNavigation {...navigation} />}
          <h1>{pages[page]}</h1>
          {entry && (
            <button className="outline" onClick={() => open("Export PDF")}>
              <Download />
              Export PDF
            </button>
          )}
          <button className="primary" onClick={add}>
            <Plus />
            New {names[page]}
          </button>
        </header>
        {!page && (
          <>
            <Calendar
              day={day}
              today={today}
              pick={pick}
              j={theme}
              area={area}
              open={open}
            />
            <h2>
              {fmt(day)}{" "}
              <em>
                {visible.length} {visible.length === 1 ? "entry" : "entries"}
              </em>
            </h2>
          </>
        )}
        {page === 1 && (
          <label className="search">
            <Search />
            <input
              type="search"
              placeholder="Search entries or dates…"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
        )}
        {!modal && error && <p role="alert">{error}</p>}
        {!visible.length && (
          <article className="empty">
            <span className="symbol">
              {[<NotebookPen />, <Search />, <Target />, <ListChecks />][page]}
            </span>
            <h3>
              {
                [
                  "No entries for this day",
                  query ? "No matching entries" : "No entries yet",
                  "No goals yet",
                  "No reviews yet",
                ][page]
              }
            </h3>
            <p>
              {
                [
                  "What did you work on or learn?",
                  query
                    ? "Try another keyword or date."
                    : "Your saved entries will appear here.",
                  "Choose something you want to achieve and set a target date.",
                  "Create a checklist to reflect on your progress.",
                ][page]
              }
            </p>
            {page === 1 && query ? (
              <button className="outline" onClick={() => search("")}>
                Clear search
              </button>
            ) : (
              !mobile && (
                <button className="outline" onClick={add}>
                  <Plus />
                  {
                    [
                      "Write an entry",
                      "Write an entry",
                      "Set a goal",
                      "Create a checklist",
                    ][page]
                  }
                </button>
              )
            )}
          </article>
        )}
        {visible.map(({ i, ...v }) => (
          <article key={i}>
            <section>
              <span
                className="areaTag"
                style={{ "--tag": j.areaColors[v.area] }}
              >
                <b />
                {v.area}
              </span>
              {page === 1 && " · " + v.day}
              <div style={{ flex: 1 }} />
              <button
                title="Edit"
                onClick={() => open("Edit " + names[page], i)}
              >
                <Pencil />
              </button>
              <button
                title="Delete"
                disabled={busy}
                onClick={() =>
                  confirm(
                    "Delete " + v.title + " and any associated history?",
                  ) && save({ [key]: list.filter((_, k) => i !== k) })
                }
              >
                <Trash2 />
              </button>
            </section>
            <h3>{v.title}</h3>
            <p>{v.notes}</p>
            {v.next && (
              <p>
                <strong>Next steps</strong>
                <br />
                {v.next}
              </p>
            )}
            {page === 2 && (
              <label className="row">
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={!!v.done}
                  onChange={() => replace(i, { ...v, done: !v.done })}
                />
                {v.done ? "Completed" : "Mark complete"} · Target {v.day}
              </label>
            )}
            {page === 3 && (
              <>
                <p>
                  Every {v.interval}{" "}
                  {v.interval === 1 ? v.unit.slice(0, -1) : v.unit} ·{" "}
                  {v.day <= today ? "Due" : "Next review"} {v.day}
                </p>
                <button
                  className="outline"
                  onClick={() => open("Complete review", i)}
                >
                  Review now
                  <ArrowRight />
                </button>
                {v.history.map((h, k) => (
                  <details key={k}>
                    <summary>Reviewed {h.day}</summary>
                    {h.answers.map(({ q, answer }, n) => (
                      <p key={n}>
                        <strong>{q}</strong>
                        <br />
                        {answer}
                      </p>
                    ))}
                  </details>
                ))}
              </>
            )}
          </article>
        ))}
      </main>
      {modal && (
        <div
          className="overlay"
          onKeyDown={(e) => e.key === "Escape" && !busy && show("")}
        >
          <article
            className={appearance ? "appearance" : ""}
            role="dialog"
            aria-modal="true"
          >
            <section>
              <h2>{appearance ? "Appearance" : modal}</h2>
              <button disabled={busy} title="Close" onClick={() => show("")}>
                <X />
              </button>
            </section>
            {areaModal ? (
              <AreaEditor
                journal={j}
                original={modal === "Edit area" ? editingArea : ""}
                busy={busy}
                error={error}
                onSave={(change, next) =>
                  save(change, () => {
                    if (modal === "New area" || area === editingArea)
                      filter(next);
                  })
                }
              />
            ) : (
              <form onSubmit={submit}>
                {modal === "Export PDF" ? (
                  <>
                    {dateField("From", "start", day)}
                    {dateField("Through", "end", day)}
                    {areaField(true)}
                  </>
                ) : appearance ? (
                  <Appearance
                    value={theme}
                    recent={j.recentColors}
                    update={(change) =>
                      preview((old) => ({ ...old, ...change }))
                    }
                    art={modal === "Artwork"}
                  />
                ) : modal === "Complete review" ? (
                  item.questions.map((q, i) => (
                    <label className="wide" key={i}>
                      {q}
                      <textarea required name={"answer" + i} />
                    </label>
                  ))
                ) : (
                  editor
                )}
                {error && (
                  <p className="wide" role="alert">
                    {error}
                  </p>
                )}
                <button className="primary wide" disabled={busy}>
                  {modal === "Export PDF" ? "Download PDF" : "Save"}
                </button>
              </form>
            )}
          </article>
        </div>
      )}
    </div>
  );
}
