const iso = (d) =>
  [
    d.getFullYear(),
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
