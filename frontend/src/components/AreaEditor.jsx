import React, { useState } from "react";
import { Check, Trash2 } from "lucide-react";
import ColorWheel from "./ColorWheel.jsx";
import { contrast } from "../utils/theme.js";

const tags = [
  "#9874dc",
  "#309c90",
  "#e7a02e",
  "#e07699",
  "#5388dd",
  "#e56649",
  "#71904a",
  "#506078",
];
const groups = ["entries", "goals", "reviews"];

export function areaColors(journal, id) {
  let saved = journal.areaColors;
  if (!saved) {
    try {
      saved = JSON.parse(localStorage.getItem("area-colors-" + id));
    } catch {}
  }
  return Object.fromEntries(
    journal.areas.map((name, i) => [
      name,
      saved?.[name] && /^#[a-f0-9]{6}$/i.test(saved[name])
        ? saved[name]
        : tags[i % tags.length],
    ]),
  );
}

export function keepAreaColors(response, colors, id) {
  const key = "area-colors-" + id;
  try {
    if (response.areaColors) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(colors));
  } catch {}
  return { ...response, areaColors: response.areaColors ?? colors };
}

export default function AreaEditor({ journal, original, onSave, busy, error }) {
  const { areas, areaColors: colors } = journal;
  const [name, rename] = useState(original);
  const [color, choose] = useState(
    colors[original] ??
      tags.find((c) => !Object.values(colors).includes(c)) ??
      tags[areas.length % tags.length],
  );
  const [deleting, confirm] = useState(false);
  const [message, warn] = useState("");
  const [reset, refresh] = useState(0);
  const [destination, move] = useState("");
  const others = areas.filter((a) => a !== original);
  const count = groups.reduce(
    (n, key) => n + journal[key].filter((x) => x.area === original).length,
    0,
  );
  const needsTarget = deleting && count > 0;
  function submit(e) {
    e.preventDefault();
    const next = deleting ? destination : name.trim();
    if (needsTarget && !others.includes(next))
      return warn("Choose another area first.");
    if (
      !deleting &&
      (!next ||
        ["All areas", ...others].some(
          (a) => a.toLowerCase() === next.toLowerCase(),
        ))
    )
      return warn("Enter a unique area name.");
    const updated = deleting
      ? others
      : original
        ? areas.map((a) => (a === original ? next : a))
        : [...areas, next];
    const change = {
      areas: updated,
      areaColors: Object.fromEntries(
        updated.map((a) => [a, !deleting && a === next ? color : colors[a]]),
      ),
    };
    if (original && next !== original) {
      for (const key of groups)
        change[key] = journal[key].map((x) =>
          x.area === original ? { ...x, area: next } : x,
        );
    }
    onSave(change, next);
  }
  return (
    <form className="areaEditor" onSubmit={submit}>
      {deleting ? (
        <div className="wide">
          <strong>Delete {original}?</strong>
          {needsTarget ? (
            <>
              <p>
                {count} saved {count === 1 ? "item uses" : "items use"} this
                area.{" "}
                {others.length
                  ? "Move them to keep your history."
                  : "Create another area first so you can move your history."}
              </p>
              {others.length > 0 && (
                <label>
                  Move to
                  <select
                    required
                    value={destination}
                    onChange={(e) => move(e.target.value)}
                  >
                    <option value="">Choose an area</option>
                    {others.map((a) => (
                      <option key={a}>{a}</option>
                    ))}
                  </select>
                </label>
              )}
            </>
          ) : (
            <p>This area is empty.</p>
          )}
        </div>
      ) : (
        <>
          <label className="wide">
            Area name
            <input
              required
              autoFocus
              maxLength={50}
              placeholder="e.g. Animation"
              value={name}
              onChange={(e) => {
                rename(e.target.value);
                warn("");
              }}
            />
          </label>
          <div className="wide">
            <section>
              <strong>Tag color</strong>
              <span className="areaTag" style={{ "--tag": color }}>
                <b />
                {name.trim() || "New area"}
              </span>
            </section>
            <div className="swatches">
              {tags.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={c}
                  aria-pressed={c === color}
                  style={{ background: c, color: contrast(c) }}
                  onClick={() => {
                    choose(c);
                    refresh(reset + 1);
                  }}
                >
                  {c === color && <Check />}
                </button>
              ))}
            </div>
            <ColorWheel
              key={reset}
              color={color}
              change={choose}
              label="Custom tag color"
            />
          </div>
        </>
      )}
      {(message || error) && (
        <p className="wide" role="alert">
          {message || error}
        </p>
      )}
      <section className="wide">
        {original &&
          (deleting ? (
            <button type="button" onClick={() => confirm(false)}>
              Cancel
            </button>
          ) : (
            <button
              type="button"
              className="removeArea"
              onClick={() => {
                confirm(true);
                warn("");
              }}
            >
              <Trash2 />
              Delete area
            </button>
          ))}
        <button
          className={deleting ? "confirmRemove" : "primary"}
          disabled={busy || (needsTarget && !destination)}
        >
          {deleting
            ? needsTarget
              ? "Move and delete"
              : "Confirm deletion"
            : original
              ? "Save changes"
              : "Create area"}
        </button>
      </section>
    </form>
  );
}
