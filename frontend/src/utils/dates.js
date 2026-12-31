const iso = (d) =>
  [
    String(d.getFullYear()).padStart(4, "0"),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
const date = (s) => new Date(s + "T12:00:00");
function shift(s, n, unit = "days") {
  const d = date(s);
  if (unit === "months") {
    d.setMonth(d.getMonth() + n, 1);
    d.setDate(
      Math.min(
        date(s).getDate(),
        new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(),
      ),
    );
  } else d.setDate(d.getDate() + n * (unit === "weeks" ? 7 : 1));
  return iso(d);
}
const fmt = (s, options = { weekday: "long", month: "long", day: "numeric" }) =>
  date(s).toLocaleDateString("en-US", options);

export { iso, date, shift, fmt };

const intervals = [
  [365, "year"],
  [30, "month"],
  [7, "week"],
  [1, "day"],
];

export function relativeDate(day, today) {
  // ISO date-only strings use UTC midnight, so daylight saving cannot shift the count.
  const offset = (Date.parse(day) - Date.parse(today)) / 86400000;
  if (offset === 0) return "Today";
  if (offset === -1) return "Yesterday";
  if (offset === 1) return "Tomorrow";

  const days = Math.abs(offset);
  const [size, unit] = intervals.find(([threshold]) => days >= threshold);
  const count = Math.floor(days / size);
  const label = `${count} ${unit}${count === 1 ? "" : "s"}`;
  return offset < 0 ? `${label} ago` : `In ${label}`;
}
