"use client";
import { useActionState, useState, useEffect, useRef } from "react";
import { Eye, EyeOff, ArrowRight, LoaderCircle, CalendarDays, Store, CircleCheck, CircleAlert } from "lucide-react";
import { authenticate } from "@/app/auth/actions";
import GoogleAuth from "@/components/GoogleAuth";

const labels = {
  login: "Sign in",
  register: "Create account",
  recover: "Send reset link",
  change: "Update password",
};
type Action = keyof typeof labels;
function Password({
  field,
  title,
  login = false,
}: {
  field: string;
  title: string;
  login?: boolean;
}) {
  const [show, set] = useState(false);
  const [value, setValue] = useState("");
  const strength =
    Number(value.length >= 10) +
    Number(value.length >= 14) +
    Number(/[a-z]/.test(value) && /[A-Z]/.test(value)) +
    Number(/[0-9]/.test(value)) +
    Number(/[^a-zA-Z0-9]/.test(value));
  return (
    <div>
      <label htmlFor={field}>{title}</label>
      <div className="secret">
        <input
          name={field}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={field === "repeat" ? "Repeat your password" : login ? "Enter your password" : "Create a secure password"}
          id={field}
          type={show ? "text" : "password"}
          required
          maxLength={128}
          minLength={login ? 1 : 10}
          autoComplete={login ? "current-password" : "new-password"}
        />
        <button
          aria-label={(show ? "Hide " : "Show ") + title.toLowerCase()}
          type="button"
          onClick={() => set(!show)}
        >
          <span className="dl-password-icon" key={show ? "visible" : "hidden"}>
            {show ? <EyeOff /> : <Eye />}
          </span>
        </button>
      </div>
      {!login && field === "password" && value.length > 0 && (
        <div className="dl-password-strength">
          <div className="dl-strength-bars" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((level) => (
              <span
                key={level}
                className={level <= strength ? "filled" : ""}
              />
            ))}
          </div>
          <small aria-live="polite">
            {value.length < 10
              ? "Use at least 10 characters"
              : strength < 3
                ? "Basic password"
                : strength < 5
                  ? "Good password"
                  : "Strong password"}
          </small>
        </div>
      )}
    </div>
  );
}
function AuthFeedback({
  message,
  pending,
}: {
  message: string;
  pending: boolean;
}) {
  if (!message || pending) return null;

  const success =
    message.startsWith("Check your email for a confirmation link.") ||
    message.startsWith("If this account exists,") ||
    message === "Password updated.";

  return (
    <div
      className={`dl-auth-feedback ${success ? "is-success" : "is-error"}`}
      role={success ? "status" : "alert"}
    >
      {success ? (
        <CircleCheck size={20} aria-hidden="true" />
      ) : (
        <CircleAlert size={20} aria-hidden="true" />
      )}
      <span>{message}</span>
    </div>
  );
}
function Fields({ action }: { action: Action }) {
  const [message, submit, pending] = useActionState(authenticate, "");
  const login = action === "login";
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const form = formRef.current;
    if (!form || login || action === "recover") return;

    const password = form.elements.namedItem("password");
    const repeat = form.elements.namedItem("repeat");

    if (
      !(password instanceof HTMLInputElement) ||
      !(repeat instanceof HTMLInputElement)
    ) return;

    const validate = () => {
      repeat.setCustomValidity(
        repeat.value && repeat.value !== password.value
          ? "Your passwords do not match."
          : ""
      );
    };

    password.addEventListener("input", validate);
    repeat.addEventListener("input", validate);

    return () => {
      password.removeEventListener("input", validate);
      repeat.removeEventListener("input", validate);
    };
  }, [action, login]);
  return (
    <form action={submit} ref={formRef}>
      <input name="action" type="hidden" value={action} />
      {action === "register" && (
        <>
          <label>
            Full name
            <input name="name" required autoComplete="name" placeholder="Your full name" maxLength={80} />
          </label>
          <fieldset className="dl-profile-fieldset">
            <legend>Choose how to get started</legend>

            <div className="dl-profile-options">
              <label className="dl-profile-option">
                <input
                  type="radio"
                  name="interest"
                  value="customer"
                  defaultChecked
                  required
                />
                <span className="dl-profile-card">
                  <CalendarDays size={23} />
                  <strong>Personal</strong>
                  <small>Book appointments and skip queues.</small>
                </span>
              </label>

              <label className="dl-profile-option">
                <input
                  type="radio"
                  name="interest"
                  value="business"
                  required
                />
                <span className="dl-profile-card">
                  <Store size={23} />
                  <strong>Business</strong>
                  <small>Manage your bookings and customers.</small>
                </span>
              </label>
            </div>

            <p className="dl-profile-note">
              Switch between modes anytime.
            </p>
          </fieldset>
        </>
      )}
      {action !== "change" && (
        <label>
          Email
          <input
            name="email"
            type="email"
            autoComplete="email" placeholder="you@example.com"
            required
            maxLength={254}
          />
        </label>
      )}
      {action !== "recover" && (
        <Password
          field="password"
          title={login ? "Password" : "New password (10+ characters)"}
          login={login}
        />
      )}
      {!login && action !== "recover" && (
        <Password field="repeat" title="Confirm password" />
      )}
      <AuthFeedback message={message} pending={pending} />
      <button disabled={pending} className="btn accent">
        {pending ? "Please wait…" : labels[action]}
        {pending ? <LoaderCircle className="dl-auth-spinner" /> : <ArrowRight />}
      </button>
    </form>
  );
}
export default function Credentials({ change = false }: { change?: boolean }) {
  const [action, set] = useState<Action>(change ? "change" : "login");
  return (
    <>
      {!change && (
        <div className="tabs">
          {(["login", "register"] as const).map((a) => (
            <button key={a} aria-pressed={action === a} onClick={() => set(a)}>
              {labels[a]}
            </button>
          ))}
        </div>
      )}
            {!change && (
        <div className="dl-auth-heading" key={"heading-" + action}>
          <h2>
            {action === "login"
              ? "Welcome back."
              : action === "register"
                ? "Create your account."
                : "Forgot your password?"}
          </h2>
          <p>
            {action === "login"
              ? "Sign in to pick up where you left off."
              : action === "register"
                ? "Make more time for what matters with Dayloop."
                : "Enter your email and we will send you a secure reset link."}
          </p>
        </div>
      )}
      {!change && (action === "login" || action === "register") && (
        <GoogleAuth />
      )}

      <Fields key={"fields-" + action} action={action} />
      {!change && action !== "register" && (
        <button
          className="help"
          onClick={() => set(action === "login" ? "recover" : "login")}
        >
          {action === "login" ? "Forgot password?" : "Back to sign in"}
        </button>
      )}
    </>
  );
}
