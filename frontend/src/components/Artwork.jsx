import React from "react";
import hills from "../assets/hills.svg";

const palettes = {
  Peach: ["#ffedda", "#ffbd86", "#ed7950", "#8e392e"],
  Rose: ["#ffe7ef", "#ffadc6", "#da598c", "#802659"],
  Lilac: ["#efe8ff", "#c9abff", "#8961ce", "#422c79"],
  Ocean: ["#dff4ff", "#92d6fb", "#3888ce", "#184682"],
  Mint: ["#def6ee", "#82d8be", "#349f91", "#135557"],
  Moss: ["#eef2d9", "#c5d789", "#7d9d4c", "#354f37"],
  Honey: ["#fff2c7", "#ffda6a", "#d79032", "#87462c"],
  Slate: ["#ebeff3", "#b3bfcd", "#70849a", "#324059"],
  Midnight: ["#e1e4ff", "#797aca", "#454389", "#171a42"],
};
const scenes = [
  "Desk",
  "Sunset",
  "Forest",
  "Sailboats",
  "Skyline",
  "Wildflowers",
  "Orbit",
  "Dunes",
  "Peaks",
  "Abstract",
  "Plain",
];
export const validArtwork = (scene, palette) => scenes.includes(scene) && Object.hasOwn(palettes, palette);
const repeat = (n, draw) =>
  Array.from({ length: n }, (_, i) => <g key={i}>{draw(i)}</g>);

export function Artwork({ scene = "Sunset", palette = "Peach" }) {
  if (scene === "Desk") return <div aria-hidden="true" className="desk" />;
  const [paper, sky, mid, deep] = palettes[palette] || palettes.Peach;
  if (scene === "Sunset" && palette === "Peach")
    return <img alt="" src={hills} />;
  const night = ["Orbit", "Skyline"].includes(scene);
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 200"
      preserveAspectRatio="xMaxYMid slice"
    >
      <rect width="400" height="200" fill={scene === "Plain" ? paper : sky} />
      {night &&
        repeat(38, (i) => (
          <circle
            cx={(i * 113) % 398}
            cy={(i * 37) % 110}
            r={(i % 3) * 0.6 + 0.6}
            fill="white"
          />
        ))}
      {!["Plain", "Wildflowers", "Abstract"].includes(scene) && (
        <circle cx="258" cy="78" r="47" fill="#fff6d4" />
      )}
      {["Forest", "Sunset", "Dunes", "Peaks"].includes(scene) && (
        <>
          <path
            d="M0 130Q90 54 212 116T400 77V200H0"
            fill={mid}
            opacity=".48"
          />
          {scene === "Peaks" && (
            <>
              <path
                d="M60 183 182 55 239 118 328 19 415 128V200H60"
                fill={deep}
              />
              <path
                d="M145 94 182 55 215 92 193 81 181 94 173 79ZM282 70 328 19 371 73 338 54 324 70 309 54Z"
                fill="white"
              />
            </>
          )}
          <path d="M0 124 Q80 85 181 132T400 87V200H0" fill={mid} />
          <path d="M0 187 Q135 199 223 155T400 137V200H0" fill={deep} />
          {scene !== "Peaks" && (
            <path
              d="M240 200Q348 175 271 161T283 139Q170 146 247 164T177 200"
              fill={paper}
            />
          )}
          {["Forest", "Sunset"].includes(scene) &&
            repeat(scene === "Forest" ? 24 : 6, (i) => (
              <path
                transform={`translate(${392 - i * 14} ${180 - (i % 4) * 8}) scale(${(scene === "Forest" ? 1.2 : 0.7) + (i % 5) * 0.22})`}
                fill={deep}
                d="M0-62 -11-35 -5-37 -16-13 -9-16 -20 0H20L9-16 16-13 5-37 11-35Z"
              />
            ))}
          {scene === "Dunes" && (
            <path
              d="M322 110v-46q6-8 10 0v22q10 1 10-14h8q0 24-18 23v15h-10q-17 0-17-23h8q0 15 9 12Z"
              fill={deep}
            />
          )}
        </>
      )}
      {scene === "Sailboats" && (
        <>
          <path fill={mid} d="M0 107H400V200H0Z" />
          {repeat(16, (i) => (
            <path
              stroke={paper}
              opacity=".65"
              d={`M${(i * 61) % 376} ${110 + ((i * 23) % 86)}h${12 + (i % 4) * 12}`}
            />
          ))}
          {repeat(2, (i) => (
            <g
              transform={
                i ? "translate(155 120) scale(.55)" : "translate(307 148)"
              }
            >
              <path d="M-40 0H40L23 15H-25Z" fill={deep} />
              <path d="M-34-6H-3V-82ZM4-62V-6H36Z" fill="white" />
            </g>
          ))}
        </>
      )}
      {scene === "Skyline" &&
        repeat(14, (i) => (
          <g transform={`translate(${i * 30} ${42 + ((i * 43) % 83)})`}>
            <rect width="31" height="165" fill={i % 2 ? mid : deep} />
            {repeat(8, (k) => (
              <path
                stroke={k % 3 ? paper : sky}
                strokeWidth="4"
                d={`M5 ${10 + 14 * k}h6m6 0h6`}
              />
            ))}
          </g>
        ))}
      {scene === "Wildflowers" &&
        repeat(13, (i) => (
          <g transform={`translate(${i * 29 + 36} ${43 + ((i * 67) % 118)})`}>
            <path
              stroke={deep}
              fill="none"
              strokeWidth="3"
              d="M0 0Q-20 63 8 170"
            />
            {repeat(7, (k) => (
              <ellipse
                rx="10"
                ry="20"
                cy="-17"
                transform={`rotate(${(k * 360) / 7})`}
                fill={[mid, paper, deep][i % 3]}
              />
            ))}
            <circle r="10" fill="#ffce63" />
          </g>
        ))}
      {scene === "Orbit" && (
        <>
          <ellipse
            cx="258"
            cy="78"
            rx="94"
            ry="14"
            transform="rotate(-23 258 78)"
            fill="none"
            stroke={mid}
            strokeWidth="7"
          />
          <circle cx="364" cy="40" r="15" fill={deep} />
          <path d="M0 200Q235 94 400 164V200" fill={deep} />
        </>
      )}
      {scene === "Abstract" &&
        repeat(8, (i) => (
          <circle
            cx="301"
            cy="195"
            r={185 - 23 * i}
            fill={[mid, paper, deep, sky][i % 4]}
          />
        ))}
    </svg>
  );
}
export function bannerColor(palette) {
  return (palettes[palette] || palettes.Peach)[0];
}
export function Gallery({ journal, update }) {
  const palette = journal.palette || "Peach";
  return (
    <div className="wide gallery">
      <label>
        Calendar palette
        <select
          name="palette"
          value={palette}
          onChange={(e) => update({ palette: e.target.value })}
        >
          {Object.keys(palettes).map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
      <p>
        Desk uses your accent color. The palette applies to the other scenes.
      </p>
      <fieldset>
        <legend>Daily log artwork</legend>
        {scenes.map((s) => (
          <label key={s}>
            <input
              type="radio"
              name="scene"
              value={s}
              checked={s === journal.scene}
              onChange={() => update({ scene: s })}
            />
            <Artwork scene={s} palette={palette} />
            {s}
          </label>
        ))}
      </fieldset>
    </div>
  );
}
