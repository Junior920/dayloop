"use client";

import { CalendarPlus } from "lucide-react";

type Appointment = { id: string; start: string; end: string; code: string; business: string };

function fold(line: string) {
  const encoder = new TextEncoder();
  let result = "";
  let width = 0;
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    if (width + size > 75) {
      result += "\r\n ";
      width = 1;
    }
    result += ch;
    width += size;
  }
  return result;
}

function stamp(value: number) {
  return new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export default function SaveAppointment({ id, start, end, code, business }: Appointment) {
  const from = Date.parse(start);
  const to = Date.parse(end);
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return null;

  function save() {
    const title = ((business || "Dayloop") + " · " + code)
      .replace(/[\r\n]+/g, " ").replace(/[\\,;]/g, "\\$&");
    const text = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Dayloop//Visits//EN",
      "BEGIN:VEVENT", "UID:" + String(id).replace(/[^a-z0-9-]/gi, "") + "@dayloop",
      "DTSTAMP:" + stamp(Date.now()), "DTSTART:" + stamp(from), "DTEND:" + stamp(to),
      "SUMMARY:" + title, "END:VEVENT", "END:VCALENDAR",
    ].map(fold).join("\r\n") + "\r\n";
    const url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "Dayloop-" + code + ".ics";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  return (
    <button type="button" className="v60Save" onClick={save} aria-label={"Save " + code + " to calendar"}>
      <CalendarPlus size={18} aria-hidden="true" /> Save to calendar
    </button>
  );
}
