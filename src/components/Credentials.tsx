"use client";
import { useActionState, useState } from "react";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import { authenticate } from "@/app/auth/actions";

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
  return (
    <div>
      <label htmlFor={field}>{title}</label>
      <div className="secret">
        <input
          name={field}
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
          {show ? <EyeOff /> : <Eye />}
        </button>
      </div>
    </div>
  );
}
function Fields({ action }: { action: Action }) {
  const [message, submit, pending] = useActionState(authenticate, "");
  const login = action === "login";
  return (
    <form action={submit}>
      <input name="action" type="hidden" value={action} />
      {action === "register" && (
        <>
          <label>
            Full name
            <input name="name" required autoComplete="name" maxLength={80} />
          </label>
          <label>
            I want to
            <select name="interest">
              <option value="customer">Book services</option>
              <option value="business">Set up a business</option>
            </select>
          </label>
          <p>
            Business registration starts with your personal account. Shop setup
            comes later.
          </p>
        </>
      )}
      {action !== "change" && (
        <label>
          Email
          <input
            name="email"
            type="email"
            autoComplete="email"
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
      <p role="status">{message}</p>
      <button disabled={pending} className="btn accent">
        {pending ? "Working…" : labels[action]}
        <ArrowRight />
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
      {action === "recover" && <h3>Reset your password</h3>}
      <Fields key={action} action={action} />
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
