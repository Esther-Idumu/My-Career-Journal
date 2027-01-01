import { checkRateLimit } from "../services/rateLimit.js";
import { accountError } from "../utils/validation.js";
import { loginTheme, themeStyle } from "../utils/theme.js";
import React, { useState } from "react";
import { BookOpen, Eye, EyeOff, ArrowRight } from "lucide-react";

export async function accountRequest(action, credentials = {}) {
  const r = await fetch("/api/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Journal": "1" },
    body: JSON.stringify(credentials),
  });
  checkRateLimit(r);
  if (!r.ok) {
    if (r.status === 401)
      throw Error("Check your email and password and try again.");
    if (r.status === 409)
      throw Error("This email is already in use. Try signing in.");
    if (r.status === 422)
      throw Error(
        "Check your email and use a password of 8 to 256 characters.",
      );
    throw Error("We couldn't connect. Please try again.");
  }
  location.reload();
}

export default function Account({ unavailable = false, retryMessage }) {
  const [theme] = useState(loginTheme);
  const [visible, reveal] = useState(false);

  const [register, switchMode] = useState(false),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const action = register ? "register" : "login";
  const passwordId = register ? "new-password" : "current-password";
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const email = form.elements.namedItem("email");
    // Read the actual fields, including fills that didn't dispatch input events.
    // Remove surrounding whitespace and invisible copy/paste marks only from email.
    const cleaned = email.value.replace(
      /^[\s\u200B\u200E\u200F]+|[\s\u200B\u200E\u200F]+$/gu,
      "",
    );
    if (email.value !== cleaned) email.value = cleaned;
    if (!form.reportValidity()) return;
    const password = form.elements.namedItem("password").value;
    const issue = accountError(email.value, password, register);
    if (issue) return fail(issue);
    wait(true);
    fail("");
    try {
      await accountRequest(action, { email: email.value, password });
    } catch (err) {
      fail(
        err instanceof TypeError
          ? "Check your connection and try again."
          : err.message,
      );
      wait(false);
    }
  }
  return (
    <div
      className={"app auth" + (theme.dark ? " dark" : "")}
      style={themeStyle(theme)}
    >
      <main>
        <strong className="brand">
          <i>
            <BookOpen />
          </i>
          Career Journal
        </strong>
        <div className="panel">
          {unavailable ? (
            <>
              <h1>We couldn't open your journal</h1>
              <p>{retryMessage || "Check your connection and try again."}</p>
              <button
                className="primary retry"
                onClick={() => location.reload()}
              >
                Try again
              </button>
            </>
          ) : (
            <>
              <h1>{register ? "Create your account" : "Welcome back"}</h1>
              <p>
                {register
                  ? "Start a journal for your work, skills and goals."
                  : "Sign in to continue your journal."}
              </p>
              <form
                id={action}
                method="post"
                action={"/api/" + action}
                autoComplete="on"
                noValidate
                onSubmit={submit}
              >
                <label>
                  Email address
                  <input
                    id="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    inputMode="email"
                    enterKeyHint="next"
                    type="email"
                    name="email"
                    autoComplete="username"
                    placeholder="you@example.com"
                    required
                    maxLength={254}
                  />
                </label>
                <div>
                  <label htmlFor={passwordId}>Password</label>
                  <div className="password">
                    <input
                      id={passwordId}
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint="go"
                      key={passwordId}
                      name="password"
                      type={visible ? "text" : "password"}
                      placeholder={
                        register ? "Create a password" : "Enter your password"
                      }
                      autoComplete={passwordId}
                      minLength={8}
                      maxLength={256}
                      required
                      aria-describedby={register ? "hint" : undefined}
                    />
                    <button
                      type="button"
                      className="eye"
                      aria-label={visible ? "Hide password" : "Show password"}
                      onClick={() => reveal(!visible)}
                    >
                      {visible ? <EyeOff /> : <Eye />}
                    </button>
                  </div>
                  {register && (
                    <span id="hint" className="hint">
                      Use at least 8 characters.
                    </span>
                  )}
                </div>
                {error && <p role="alert">{error}</p>}
                <button type="submit" className="primary" disabled={busy}>
                  {register
                    ? busy
                      ? "Creating account..."
                      : "Create account"
                    : busy
                      ? "Signing in..."
                      : "Sign in"}
                  <ArrowRight />
                </button>
              </form>
              <p className="switch">
                {register
                  ? "Already have an account?"
                  : "New to Career Journal?"}{" "}
                <button
                  disabled={busy}
                  onClick={() => {
                    switchMode(!register);
                    fail("");
                    reveal(false);
                  }}
                >
                  {register ? "Sign in" : "Create account"}
                </button>
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
