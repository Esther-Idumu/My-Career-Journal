import source from "../assets/desk.svg?raw";

export const navy = "#173967";
export const presets = {
  Navy: navy,
  Matte: "#50515b",
  Pink: "#ef80ad",
  Sky: "#72bff2",
  Iris: "#8365db",
  Pine: "#227666",
  Sunset: "#ef683e",
  Honey: "#efb947",
};
export const valid = (c) => /^#[0-9a-f]{6}$/i.test(c);
export function loginTheme() {
  try {
    const saved = JSON.parse(localStorage.getItem("journal-theme"));
    if (valid(saved?.color))
      return { color: saved.color, dark: saved.dark === true };
  } catch {}
  return { color: navy, dark: false };
}
export function rememberTheme({ color, dark }) {
  try {
    localStorage.setItem("journal-theme", JSON.stringify({ color, dark }));
  } catch {}
}
export function recentColors(color, previous, history = []) {
  return [
    ...new Set(
      [color, previous, ...history].filter(valid).map((c) => c.toLowerCase()),
    ),
  ].slice(0, 8);
}
const rgb = (c) =>
  c
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16));
export const hex = (values) =>
  "#" + values.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
function mix(a, b, t) {
  const other = rgb(b);
  return hex(rgb(a).map((v, i) => v * (1 - t) + other[i] * t));
}
export function contrast(color) {
  const [r, g, b] = rgb(color)
    .map((v) => v / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#101722" : "#ffffff";
}
export function themeStyle({ color, dark }) {
  const accent = valid(color) ? color : navy;
  const cover = mix(accent, "#112348", 0.24);
  const art = source
    .replaceAll("#224bbb", accent)
    .replaceAll("#1752ac", accent)
    .replaceAll("#102b56", cover)
    .replaceAll("#132e60", cover)
    .replaceAll("#548ad6", mix(accent, "#ffffff", 0.32))
    .replaceAll("#c4b3ee", mix(accent, "#ffffff", 0.64))
    .replaceAll("#7661aa", cover)
    .replaceAll("#387699", mix(accent, "#60bcca", 0.4));
  const gold = accent === navy ? "#efb947" : mix(accent, "#ffffff", 0.55);
  return {
    "--accent": accent,
    "--ink": contrast(accent),
    "--gold": dark ? mix(gold, "#111f32", 0.5) : gold,
    "--desk": 'url("data:image/svg+xml,' + encodeURIComponent(art) + '")',
  };
}
export function toHSV(color) {
  const [r, g, b] = rgb(color).map((x) => x / 255);
  const v = Math.max(r, g, b),
    delta = v - Math.min(r, g, b);
  const h = !delta
    ? 0
    : v === r
      ? (g - b) / delta
      : v === g
        ? 2 + (b - r) / delta
        : 4 + (r - g) / delta;
  return [(h * 60 + 360) % 360, v ? delta / v : 0, v];
}
export function fromHSV([h, s, v]) {
  return hex(
    [5, 3, 1].map((n) => {
      const k = (n + h / 60) % 6;
      return 255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)));
    }),
  );
}

// Older API responses omit recentColors. Keep a per-account copy until the next upgraded save.
export function restoreColors(data, id) {
  if (!data || data.recentColors) return data;
  try {
    const colors = JSON.parse(localStorage.getItem("recent-colors-" + id));
    if (Array.isArray(colors))
      return { ...data, recentColors: colors.filter(valid).slice(0, 8) };
  } catch {}
  return data;
}
export function savedJournal(data, colors, id) {
  const key = "recent-colors-" + id;
  try {
    if (data.recentColors) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(colors));
  } catch {}
  return data.recentColors ? data : { ...data, recentColors: colors };
}
