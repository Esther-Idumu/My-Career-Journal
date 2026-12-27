import React, { useState } from "react";
import { toHSV, fromHSV } from "../utils/theme.js";
export default function ColorWheel({ color, change, label = "Custom accent" }) {
  const [[h, s, v], set] = useState(() => toHSV(color));
  function update(next) {
    set(next);
    change(fromHSV(next));
  }
  function point(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * 2) / rect.width - 1,
      y = ((e.clientY - rect.top) * 2) / rect.height - 1;
    update([
      ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360,
      Math.min(1, Math.hypot(x, y)),
      v,
    ]);
  }
  const angle = (h * Math.PI) / 180;
  return (
    <div className="wheelBox">
      <div
        className="wheel"
        role="slider"
        aria-label="Color wheel"
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(h)}
        aria-valuetext={color}
        tabIndex={0}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          point(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) point(e);
        }}
        onKeyDown={(e) => {
          const keys = {
            ArrowLeft: [(h + 355) % 360, s, v],
            ArrowRight: [(h + 5) % 360, s, v],
            ArrowUp: [h, Math.min(1, s + 0.05), v],
            ArrowDown: [h, Math.max(0, s - 0.05), v],
          };
          if (keys[e.key]) {
            e.preventDefault();
            update(keys[e.key]);
          }
        }}
        style={{ "--shade": 1 - v }}
      >
        <span
          style={{
            left: 50 + 50 * s * Math.cos(angle) + "%",
            top: 50 + 50 * s * Math.sin(angle) + "%",
            background: color,
          }}
        />
      </div>
      <div>
        <label>
          Brightness
          <input
            aria-label="Brightness"
            type="range"
            min="0"
            max="100"
            value={Math.round(v * 100)}
            onChange={(e) => update([h, s, +e.target.value / 100])}
            style={{
              background:
                "linear-gradient(to right,black," + fromHSV([h, s, 1]) + ")",
            }}
          />
        </label>
        <label className="custom">
          Custom color
          <input
            type="color"
            aria-label={label}
            value={color}
            onChange={(e) => {
              set(toHSV(e.target.value));
              change(e.target.value);
            }}
          />
          <output>{color.toUpperCase()}</output>
        </label>
      </div>
    </div>
  );
}
