import React, { useState } from "react";
import {
  Check,
  ChevronDown,
  Flag,
  Route,
  ListChecks,
  Compass,
  Lightbulb,
  PencilRuler,
  Layers,
  Telescope,
  Rocket,
  Plus,
} from "lucide-react";
import { goalTree, subgoalSeed } from "../utils/goals.js";
import { fmt } from "../utils/dates.js";
import "../styles/roadmap.css";

const icons = [Compass, Lightbulb, PencilRuler, Layers, Telescope, Rocket];
const example = [
  [
    "Drawing foundations",
    "Build confidence with simple forms.",
    ["Sketch basic shapes", "Practice gestures", "Shade a sphere"],
  ],
  [
    "Timing and motion",
    "Animate a bouncing ball with a sense of weight.",
    [
      "Mark the key poses",
      "Space the in-between frames",
      "Compare two different weights",
    ],
  ],
  [
    "Character design",
    "Give a character a distinct silhouette.",
    [
      "Explore three silhouettes",
      "Draw a turnaround",
      "Make an expression sheet",
    ],
  ],
  [
    "Walk cycles",
    "Turn four poses into a seamless loop.",
    ["Block contact poses", "Add weight shifts", "Polish the loop"],
  ],
  [
    "Short film",
    "Tell a story in fifteen seconds.",
    ["Storyboard the beats", "Build an animatic", "Animate and add sound"],
  ],
  [
    "Portfolio launch",
    "Share the strongest work from your journey.",
    ["Edit a showreel", "Publish a project page"],
  ],
].map(([title, notes, tasks], i) => ({
  id: String(i),
  title,
  notes,
  tasks: tasks.map((title, k) => ({
    id: i + "-" + k,
    title,
    done: i === 0 || (i === 1 && k === 0),
  })),
}));

function Landscape() {
  return (
    <svg className="road-landscape" viewBox="0 0 340 150" aria-hidden="true">
      <circle cx="224" cy="65" r="49" fill="var(--gold)" />
      <path
        fill="var(--road-far)"
        d="M0 150L93 45 129 79 190 12 255 89 300 52 360 137V150Z"
      />
      <path
        fill="white"
        opacity=".88"
        d="M153 53L190 12 224 52 208 45 199 54 182 38 169 52 165 46Z"
      />
      <path fill="var(--road-near)" d="M0 150Q75 63 159 98T352 73V152H0Z" />
      <path fill="var(--road-ink)" d="M0 150Q68 97 142 123T340 90V152H0Z" />
      <path
        d="M182 87 C239 97 102 103 181 119 Q223 127 198 151H144Q189 133 162 125C94 101 221 99 182 87"
        fill="#fff4d9"
      />
      {[44, 67, 267, 286, 312].map((x, i) => (
        <path
          key={x}
          transform={`translate(${x} ${137 - i * 3}) scale(${0.62 + (i % 3) * 0.22})`}
          d="M-3 0V-15H-22L-10 -37H-18L-7 -56H-12L0 -85 13 -56H8L19 -37H11L23 -15H3V0Z"
          fill="var(--road-ink)"
        />
      ))}
      <path d="M182 89V58" stroke="var(--road-ink)" strokeWidth="3" />
      <path d="M183 58L209 66 183 74Z" fill="#f5704e" />
    </svg>
  );
}

function RoadSegment() {
  return (
    <svg
      className="road-segment"
      viewBox="0 0 160 160"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {["asphalt", "markings"].map((cls) => (
        <path
          key={cls}
          className={cls}
          d="M80 -1 C80 36 26 26 26 80 S80 124 80 161"
          fill="none"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}

function phasesFor(root) {
  const active = (node) => node.children.filter((c) => c.state !== "cancelled");
  const phases = active(root);
  return (phases.length ? phases : [root]).map((phase) => {
    const tasks = [],
      stack = [phase];
    while (stack.length) {
      const node = stack.pop();
      if (node.automatic) stack.push(...active(node).reverse());
      else tasks.push(node);
    }
    return { ...phase, tasks };
  });
}

export default function Roadmaps({
  items,
  today,
  selected,
  select,
  open,
  replace,
  busy,
}) {
  const roots = goalTree(items, today).filter(
    (g) => !g.depth && g.state !== "cancelled",
  );
  const [sample, setSample] = useState(example);
  const [map, setMap] = useState(true);
  const root =
    selected === "sample"
      ? null
      : roots.find((g) => g.id === selected) || roots[0];
  const phases = root ? phasesFor(root) : sample;
  const add = (g) => open("New subgoal", -1, subgoalSeed(g));
  function toggle(task) {
    if (root) return replace(task.i, { done: !task.done });
    setSample((old) =>
      old.map((p) => ({
        ...p,
        tasks: p.tasks.map((t) =>
          t.id === task.id ? { ...t, done: !t.done } : t,
        ),
      })),
    );
  }
  return (
    <div className="journey">
      <div className="road-heading">
        {roots.length ? (
          <select
            aria-label="Roadmap goal"
            value={root?.id || "sample"}
            onChange={(e) => select(e.target.value)}
          >
            {roots.map((g) => (
              <option key={g.id} value={g.id}>
                {g.area} · {g.title}
              </option>
            ))}
            <option value="sample">Explore sample</option>
          </select>
        ) : (
          <span className="road-demo">Sample roadmap</span>
        )}
        <div className="road-switch" role="group" aria-label="Roadmap view">
          <button aria-pressed={map} onClick={() => setMap(true)}>
            <Route />
            Map
          </button>
          <button aria-pressed={!map} onClick={() => setMap(false)}>
            <ListChecks />
            List
          </button>
        </div>
      </div>
      {!root && (
        <p className="road-hint">
          Try the sample below. Changes reset when you leave. Choose{" "}
          <strong>New goal</strong> to start your own roadmap.
        </p>
      )}
      <Journey
        key={root?.id || "sample"}
        root={root}
        phases={phases}
        map={map}
        toggle={toggle}
        add={add}
        busy={busy}
      />
    </div>
  );
}

function Journey({ root, phases, map, toggle, add, busy }) {
  const count = (p) => p.tasks.filter((t) => t.done).length;
  const complete = (p) => count(p) === p.tasks.length;
  const current = phases.find((p) => !complete(p));
  const [opened, setOpened] = useState(current?.id);
  const total = phases.reduce((n, p) => n + p.tasks.length, 0);
  const done = phases.reduce((n, p) => n + count(p), 0);
  const percent = Math.floor((done / total) * 100);
  return (
    <>
      <div className="road-banner">
        <Landscape />
        <div className="road-intro">
          <small>
            {root ? root.area.toUpperCase() : "ANIMATION"} · {phases.length}{" "}
            {phases.length === 1 ? "MILESTONE" : "MILESTONES"}
          </small>
          <h2>{root?.title || "Learn 2D animation"}</h2>
          <div className="road-summary" aria-live="polite">
            <strong>{percent}%</strong>
            <div className="road-meter">
              <div style={{ width: percent + "%" }} />
            </div>
            <span>
              {done} of {total} tasks
            </span>
          </div>
        </div>
      </div>
      {root && (
        <div className="road-guide">
          <span>
            Milestones follow your subgoals. Checking tasks updates Goals.
          </span>
          <button disabled={busy} className="outline" onClick={() => add(root)}>
            <Plus />
            Add milestone
          </button>
        </div>
      )}
      <ol className={map ? "road-map" : "road-list"}>
        {phases.map((p, i) => {
          const Icon = icons[i % icons.length];
          const expanded = opened === p.id;
          const status = complete(p)
            ? "Complete"
            : p.state === "paused"
              ? "Paused"
              : p.overdue
                ? "Overdue"
                : count(p) || p.state === "in_progress"
                  ? "In progress"
                  : "Not started";
          return (
            <li
              key={p.id}
              className={
                "road-stop tone-" + (i % 3) + (complete(p) ? " reached" : "")
              }
            >
              {map && <RoadSegment />}
              <div className="road-panel">
                <button
                  className="road-card"
                  aria-expanded={expanded}
                  aria-controls={"phase-" + p.id}
                  onClick={() => setOpened(expanded ? null : p.id)}
                >
                  <span className="road-pin">
                    {complete(p) ? <Check /> : String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="road-symbol">
                    <Icon />
                  </span>
                  <span className="road-copy">
                    <span className="road-state">
                      {status} · {count(p)}/{p.tasks.length}
                    </span>
                    <strong>{p.title}</strong>
                    {root && (
                      <span>
                        Due{" "}
                        {fmt(p.day, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </span>
                    )}
                    {map && p.notes && (
                      <span className="road-notes">{p.notes}</span>
                    )}
                  </span>
                  <ChevronDown className="road-chevron" />
                </button>
                <div
                  id={"phase-" + p.id}
                  hidden={!expanded}
                  className="road-tasks"
                >
                  {p.tasks.map((t) => (
                    <label key={t.id}>
                      <input
                        type="checkbox"
                        disabled={busy}
                        checked={!!t.done}
                        onChange={() => toggle(t)}
                      />
                      <span>{t.id === p.id ? "Mark complete" : t.title}</span>
                    </label>
                  ))}
                  {root && p.id !== root.id && (
                    <button disabled={busy} onClick={() => add(p)}>
                      <Plus />
                      Add task
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="road-finish">
        <Flag />
        {done === total ? "Roadmap complete" : "Finish"}
      </div>
    </>
  );
}
