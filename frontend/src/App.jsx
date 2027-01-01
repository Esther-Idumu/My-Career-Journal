import Roadmaps from "./components/Roadmap.jsx";
import Goals from "./components/Goals.jsx";
import GoalFields from "./components/GoalFields.jsx";
import { limits, textError, itemError, reportError, validColor } from "./utils/validation.js";
import { validArtwork } from "./components/Artwork.jsx";
import MobileNavigation, { useMobile } from "./components/MobileNavigation.jsx";
import AreaEditor, { areaColors } from "./components/AreaEditor.jsx";
import { downloadReport, saveItem, saveArea, saveTheme, areaId } from "./services/journal.js";
import Sidebar, { pages } from "./components/Sidebar.jsx";
import Calendar from "./components/Calendar.jsx";
import Appearance from "./components/Appearance.jsx";
import {
  themeStyle,
  rememberTheme,
  restoreColors,
  navy,
} from "./utils/theme.js";
import React, { useState, useEffect } from "react";
import useToday from "./hooks/useToday.js";
import { fmt } from "./utils/dates.js";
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
  preferenceVersion: 1,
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
const names = ["entry", "entry", "goal", "checklist", "goal"];
const lists = ["entries", "entries", "goals", "reviews", "goals"];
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
  const [roadId, selectRoad] = useState("");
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
  function open(type, i = -1, seed = {}) {
    preview(seed);
    edit(i);
    show(type);
    fail("");
  }
  async function save(change, after) {
    wait(true);
    fail("");
    try {
      const updated = await change();
      set(updated);
      show("");
      after?.(updated);
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  function replace(i, v, after) {
    save(() => saveItem(user, j, key, i, v), after);
  }
  function submit(e) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.target),
      v = Object.fromEntries(f);
    for (const k in v) v[k] = v[k].trim();
    if (modal === "Export PDF") {
      const issue = reportError(v, j);
      if (issue) return fail(issue);
      if (v.area) v.area_id = areaId(j, v.area);
      delete v.area;
      return save(async () => {
        await downloadReport(user, v);
        return j;
      });
    }
    if (appearance) {
      if (!validColor(theme.color)) return fail("Choose a valid accent color.");
      if (!validArtwork(theme.scene, theme.palette)) return fail("Choose a supported scene and palette.");
      return save(() => saveTheme(user, j, theme));
    }
    if (modal === "Complete review") {
      const answers = item.questions.map((q, i) => ({
        q,
        answer: v["answer" + i],
      }));
      if (answers.length > limits.questions) return fail("Edit this checklist to use at most 50 questions.");
      for (const [i, row] of answers.entries()) {
        const issue = textError(row.answer, "answer " + (i + 1), limits.details);
        if (issue) {
          e.currentTarget.elements.namedItem("answer" + i)?.focus();
          return fail(issue);
        }
      }
      return save(() => saveItem(user, j, key, index, item, {
        submitted_date: today,
        answers: answers.map(x => x.answer),
      }));
    }
    if (page === 3) {
      v.questions = v.questions
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean);
      if (!v.questions.length) return fail("Add at least one question.");
      v.interval = Number(v.interval);
      v.history = item.history || [];
    }
    const issue = itemError(v, key, j.areas);
    if (issue) return fail(issue);
    replace(index, { ...item, ...v }, (updated) => {
      if (page === 4 && !v.parent) selectRoad(updated.goals.at(-1).id);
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
      <input required type="date" min="0001-01-01" max="9999-12-31" name={name} defaultValue={value} />
    </label>
  );
  const editor = (
    <>
      {key === "goals" ? <GoalFields item={modal==="New subgoal"?draft:item} initialArea={area} areas={j.areas} goals={j.goals} today={today} /> : <>
      {areaField()}
      {dateField(
        entry ? "Date" : "Next review",
        "day",
        item.day || (entry ? day : today),
      )}
      </>}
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
              : key === "goals"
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
              type="search" maxLength={limits.search}
              placeholder="Search entries or dates…"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
        )}
        {!modal && error && <p role="alert">{error}</p>}
        {page === 4 && <Roadmaps items={visible} today={today} selected={roadId} select={selectRoad} open={open} replace={replace} busy={busy} />}
        {page !== 4 && !visible.length && (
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
        {page===2 && visible.length>0 && <Goals items={visible} colors={j.areaColors} today={today} open={open} replace={replace} busy={busy}/> }
        {key!=="goals" && visible.map(({ i, ...v }) => (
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
                  ) && replace(i, null)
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
                  save(() => saveArea(user, j, modal === "Edit area" ? editingArea : "", change), () => {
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
