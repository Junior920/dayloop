import { Ticket, UserRound, CalendarDays, Clock3 } from "lucide-react";
import "./visit-pass.css";

const calendar = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Accra", weekday: "short", day: "numeric", month: "short", year: "numeric",
});
const clock = new Intl.DateTimeFormat("en-US", {
  timeZone: "Africa/Accra", hour: "numeric", minute: "2-digit", hour12: true,
});

export function visitDate(value: string | number) {
  const day = new Date(value);
  return Number.isFinite(day.getTime()) ? calendar.format(day) : "Date unavailable";
}

export function visitClock(value: string | number) {
  const at = new Date(value);
  return Number.isFinite(at.getTime()) ? clock.format(at).replace(/\s+/g, " ") : "Time unavailable";
}

export function visitRange(start: string | number, end: string | number) {
  const from = new Date(start);
  const to = new Date(end);
  if (!Number.isFinite(from.getTime())) return "Time unavailable";
  if (!(to > from)) return visitClock(start) + " GMT";
  const next = visitDate(start) !== visitDate(end) ? visitDate(end) + ", " : "";
  return visitClock(start) + " – " + next + visitClock(end) + " GMT";
}

export function VisitPass({ code, name, appointment = false }: {
  code: string; name?: string | null; appointment?: boolean;
}) {
  return (
    <div className="vpBand">
      <div className="vpCode">
        <span><Ticket size={18} aria-hidden />{appointment ? "Appointment" : "Queue ticket"}</span>
        <strong>{code}</strong>
      </div>
      <div className="vpPerson">
        <UserRound size={20} aria-hidden />
        <strong>{name?.trim() || "Customer"}</strong>
      </div>
    </div>
  );
}

export function VisitSchedule({ date, time, minutes }: { date: string; time?: string; minutes?: number }) {
  return (
    <dl className="vpSchedule">
      <div><dt><CalendarDays size={17} aria-hidden />Date</dt><dd>{date || "Date unavailable"}</dd></div>
      {time && <div><dt><Clock3 size={17} aria-hidden />Time</dt><dd>{time}</dd></div>}
      {!!minutes && minutes > 0 && (
        <div><dt><Clock3 size={17} aria-hidden />Service duration</dt><dd>{minutes} min</dd></div>
      )}
    </dl>
  );
}
