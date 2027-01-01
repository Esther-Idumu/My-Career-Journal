export function checkRateLimit(response) {
  if (response.status !== 429) return;
  const seconds = Number(response.headers?.get("Retry-After"));
  const amount = seconds >= 60 ? Math.ceil(seconds / 60) : seconds;
  const unit = seconds >= 60 ? "minute" : "second";
  const when = Number.isFinite(amount) && amount > 0
    ? "in " + amount + " " + unit + (amount === 1 ? "" : "s")
    : "later";
  const error = new Error("Too many requests. Try again " + when + ".");
  error.status = 429;
  throw error;
}
