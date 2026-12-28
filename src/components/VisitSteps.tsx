import Link from "next/link";
import { CalendarDays, Check, Ticket } from "lucide-react";
import "./visit-steps.css";

type Mode = "appointment" | "queue";

export function VisitSteps({ step, review = false }: { step: 1 | 2 | 3; review?: boolean }) {
  return (
    <div className="v100Track">
      <div className="v100Count" role="status">
        <strong>{step === 3 ? "Step 3 of 3" : "Step " + step + " of 3"}</strong>
        <span>{step === 1 ? "2 steps left" : step === 2 ? (review ? "1 step left · Confirm to finish" : "1 step left") : "Complete"}</span>
      </div>
      <ol aria-label="Visit progress">
        {["Visit", "Details", "Ticket"].map((label, i) => {
          const done = i + 1 < step || step === 3;
          return (
            <li key={label} aria-current={i + 1 === step ? "step" : undefined} data-done={done}>
              <span aria-hidden="true">{done ? <Check size={16} strokeWidth={3} /> : i + 1}</span>
              {label}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function VisitOptions({ mode, query }: { mode: Mode; query: string }) {
  return (
    <div className="v100Modes" role="group" aria-label="How would you like to visit?">
      {(["queue", "appointment"] as const).map(value => {
        const target = new URLSearchParams(query);
        target.set("visit", value);
        const queue = value === "queue";
        return (
          <Link key={value} href={"/discover?" + target.toString()} scroll={false} prefetch={false}
            aria-current={mode === value ? "true" : undefined}>
            {queue ? <Ticket aria-hidden="true" /> : <CalendarDays aria-hidden="true" />}
            <strong>{queue ? "Live queue" : "Book ahead"}</strong>
            <span>{queue ? "Join the line today" : "Reserve a time"}</span>
            {mode === value && <Check size={16} aria-hidden="true" />}
          </Link>
        );
      })}
    </div>
  );
}

// Only rebuild a local discovery route. Never navigate to a supplied URL.
export function editVisit(mode: Mode, trail?: string, service?: string, worker?: string) {
  const query = new URLSearchParams({ visit: mode });
  const source = new URLSearchParams(typeof trail === "string" ? trail : "");
  if (source.get("shop")) {
    for (const key of ["shop", "branch", "category", "area", "q"]) {
      const value = source.get(key);
      if (value) query.set(key, value);
    }
    if (typeof service === "string" && service) query.set("service", service);
    if (typeof worker === "string" && worker) query.set("worker", worker);
  }
  return "/discover?" + query.toString() + (query.has("shop") ? "#visit-details" : "");
}
