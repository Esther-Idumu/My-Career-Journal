import ColorWheel from "./ColorWheel.jsx";
import React, { useState } from "react";
import { Check, Sun, Moon } from "lucide-react";
import { Gallery } from "./Artwork.jsx";
import { presets, contrast, valid } from "../utils/theme.js";

export default function Appearance({ value, update, recent, art }) {
  const [tab, choose] = useState(art ? "Artwork" : "Theme");
  const [reset, refresh] = useState(0);
  function swatches(options) {
    return (
      <div className="swatches">
        {options.map(([name, c]) => (
          <button
            type="button"
            key={name}
            aria-label={name}
            title={name}
            aria-pressed={value.color === c}
            style={{ background: c, color: contrast(c) }}
            onClick={() => {
              update({ color: c });
              refresh(reset + 1);
            }}
          >
            {value.color === c && <Check />}
          </button>
        ))}
      </div>
    );
  }
  return (
    <div className="wide preferences">
      <div className="segments">
        {["Theme", "Artwork"].map((t) => (
          <button
            type="button"
            key={t}
            aria-pressed={tab === t}
            onClick={() => choose(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Artwork" ? (
        <Gallery journal={value} update={update} />
      ) : (
        <>
          <div className="themeSample">
            <span>Daily log</span>
            <div className="desk" />
          </div>
          <div className="modes">
            {[false, true].map((d) => (
              <button
                key={String(d)}
                type="button"
                aria-pressed={value.dark === d}
                onClick={() => update({ dark: d })}
              >
                {d ? <Moon /> : <Sun />}
                {d ? "Dark" : "Light"}
              </button>
            ))}
          </div>
          <strong>Accent color</strong>
          {swatches(Object.entries(presets))}
          <ColorWheel
            key={reset}
            color={value.color}
            change={(color) => update({ color })}
          />
          {recent?.length > 0 && (
            <>
              <strong>Recent colors</strong>
              {swatches(recent.filter(valid).map((c) => [c, c]))}
            </>
          )}
        </>
      )}
    </div>
  );
}
