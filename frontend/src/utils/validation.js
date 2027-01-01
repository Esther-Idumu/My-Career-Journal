export const limits = {
  title: 255, area: 50, notes: 20000, details: 10000,
  questions: 50, question: 500, search: 200,
};

const length = value => Array.from(value).length;
export const validColor = value => /^#[a-f0-9]{6}$/i.test(value);
export const validDay = value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
  const d = new Date(value + "T00:00:00Z");
  return Number.isFinite(+d) && d.toISOString().slice(0, 10) === value;
};

export function textError(value, label, max, required = true, single = false) {
  if (required && !value?.trim()) return "Enter " + label + ".";
  if (length(value || "") > max) return "Limit " + label + " to " + max + " characters.";
  if (/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/u.test(value) || (single && /[\t\r\n]/.test(value)))
    return "Remove unsupported control characters from " + label + ".";
}

export function accountError(email, password, register) {
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return "Enter a valid email address.";
  const [local, domain] = email.split("@");
  if (register && (local.length > 64 || local.startsWith(".") || local.endsWith(".") ||
    local.includes("..") || !/^[a-z0-9.!#$%&'*+/=?^_\x60{|}~-]+$/i.test(local) ||
    domain.split(".").some(part => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(part))))
    return "Enter a valid email address.";
  if (length(password) < 8 || length(password) > 256)
    return "Use a password of 8 to 256 characters.";
  if (register && !password.trim()) return "Your password cannot contain only spaces.";
}

export function itemError(v, group, areas) {
  if (!areas.includes(v.area)) return "Choose an existing area.";
  if (!validDay(v.day)) return "Choose a valid date.";
  const title = textError(v.title, "a title", limits.title, true, true);
  if (title) return title;
  if (group === "reviews") {
    if (!Number.isInteger(v.interval) || v.interval < 1 || v.interval > 365 ||
        !["days", "weeks", "months"].includes(v.unit))
      return "Choose a whole interval from 1 to 365 days, weeks or months.";
    if (!v.questions.length || v.questions.length > limits.questions)
      return "Enter 1 to 50 questions, one per line.";
    return v.questions.map((q, i) => textError(q, "question " + (i + 1), limits.question, true, true)).find(Boolean);
  }
  if (group === "goals") {
    if (v.start && (!validDay(v.start) || v.start > v.day)) return "Start date must be on or before the target date.";
    return textError(v.notes, "plan and progress", limits.details, false);
  }
  return textError(v.notes, "work and accomplishments", limits.notes) ||
    textError(v.next, "next steps", limits.details, false);
}

export function reportError(v, j) {
  if (!validDay(v.start) || !validDay(v.end)) return "Choose two valid dates.";
  if (v.start > v.end) return "The end date must be on or after the start date.";
  if (v.area && !j.areas.includes(v.area)) return "Choose an existing area.";
  let count = 0, size = 0;
  for (const x of j.entries) {
    if (x.day < v.start || x.day > v.end || (v.area && x.area !== v.area)) continue;
    size += length(x.title) + length(x.notes) + length(x.next || "");
    if (++count > 500 || size > 500000) return "Report too large. Choose a smaller date range or area.";
  }
  if (!count) return "No entries in that date range and area.";
}
