"use client";

import Decision95 from "./Decision95";

import { useState } from "react";
import { CalendarPlus } from "lucide-react";

type Appointment = { id: string; start: string; end: string; code: string; summary?: string | null; business?: string };

function escapeField(value: string) {
  return value.replace(/[\r\n]+/g, " ").replace(/[\\,;]/g, "\\$&");
}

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

export default function SaveAppointment({ id, start, end, code, business, summary }: Appointment) {
  const [show, setShow] = useState(false);
  const [reminder, setReminder] = useState("none");
  const parts = (summary ?? "").split("·").map(part => part.trim());
  const structured = parts.length === 4 && parts.every(Boolean);
  const place = structured ? parts[1] : "";
  const service = structured ? parts[2] : "";
  const shop = parts[0] || business || "Dayloop";
  const from = Date.parse(start);
  const to = Date.parse(end);
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return null;

  function save() {
    const title = escapeField([shop, service, code].filter(Boolean).join(" · "));
    const text = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Dayloop//Visits//EN",
      "BEGIN:VEVENT", "UID:" + String(id).replace(/[^a-z0-9-]/gi, "") + "@dayloop",
      "DTSTAMP:" + stamp(Date.now()), "DTSTART:" + stamp(from), "DTEND:" + stamp(to),
      "SUMMARY:" + title, "CLASS:PRIVATE",
      ...(place ? ["LOCATION:" + escapeField(place)] : []),
      ...(reminder === "none" ? [] : [
        "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Dayloop appointment",
        "TRIGGER:-PT" + reminder + "M", "END:VALARM",
      ]),
      "END:VEVENT", "END:VCALENDAR",
    ].map(fold).join("\r\n") + "\r\n";
    const url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "Dayloop-" + code + ".ics";
    document.body.appendChild(link);
    link.click();
    setShow(false);
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  return (
    <>
    <button type="button" className="v60Save" aria-haspopup="dialog" onClick={() => setShow(true)} aria-label={"Save " + code + " to calendar"}>
      <CalendarPlus size={18} aria-hidden="true" /> Save to calendar
    </button>
    {show && (
      <Decision95 title="Save to calendar" action="Download .ics" onConfirm={save} onDismiss={() => setShow(false)}>
        <strong>{shop} · {code}</strong>
        <p>{new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Accra" }).format(from)} GMT{place ? " · " + place : ""}</p>
        <label>Calendar reminder
          <select value={reminder} onChange={event => setReminder(event.target.value)}>
            <option value="none">No added reminder</option>
            <option value="15">15 minutes before</option>
            <option value="30">30 minutes before</option>
            <option value="60">1 hour before</option>
          </select>
        </label>
        <p>Open the file in your calendar. If you reschedule or cancel, update that calendar entry too.</p>
      </Decision95>
    )}
    </>
  );
}
