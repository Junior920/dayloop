"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  X,
  CalendarDays,
  Ticket,
  Clock,
  MapPin,
  Store,
  UserRound,
  Scissors,
  CheckCircle2,
} from "lucide-react";
import {
  motion,
  AnimatePresence,
  useReducedMotion,
} from "motion/react";

export const shops = [
  {
    name: "Sunday Barbers",
    area: "Osu, Accra",
    team: ["Michael", "Yaw"],
    services: ["Haircut · GH₵50", "Beard trim · GH₵25"],
    ahead: 4,
  },
  {
    name: "Palm Studio",
    area: "Ahodwo, Kumasi",
    team: ["Ama", "Abena"],
    services: ["Wash & style · GH₵90", "Trim · GH₵40"],
    ahead: 2,
  },
];

export type Mode = "queue" | "appointment";

export function Booking({
  mode,
  shopIndex,
  close,
}: {
  mode: Mode;
  shopIndex: number;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const reducedMotion = useReducedMotion();

  const [index, select] = useState(
    shops[shopIndex] ? shopIndex : 0
  );
  const [type, setType] = useState(mode);
  const [worker, setWorker] = useState(0);
  const [service, setService] = useState(0);
  const [time, setTime] = useState("10:00");
  const [day, setDay] = useState("Tomorrow");
  const [step, setStep] = useState(0);
  const [served, setServed] = useState(0);

  const shop = shops[index];
  const queue = type === "queue";
  const ahead = Math.max(0, shop.ahead - served);
  const progress = ((served + 1) / (shop.ahead + 1)) * 100;

  const title =
    step === 0
      ? "Choose your visit"
      : step === 1
        ? "Make it yours"
        : !queue
          ? "Your appointment"
          : ahead === 0
            ? "It's your turn!"
            : ahead === 1
              ? "You're next!"
              : "Your place in line";

  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal();

    return () => {
      if (node?.open) node.close();
    };
  }, []);

  useEffect(() => {
    heading.current?.focus();
  }, [step]);

  function chooseShop(i: number) {
    select(i);
    setWorker(0);
    setService(0);
    setServed(0);
  }

  return (
    <dialog
      ref={dialog}
      className="dl-booking-dialog"
      aria-labelledby="dl-booking-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <motion.div
        className="dl-booking-shell"
        initial={reducedMotion ? false : { opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: reducedMotion ? 0 : 0.3 }}
      >
        <div className="dl-booking-top">
          <span>Interactive demo</span>

          <button
            type="button"
            className="dl-booking-close"
            aria-label="Close demo"
            onClick={close}
          >
            <X />
          </button>
        </div>

        <div className="dl-booking-steps">
          {["Visit", "Details", "Ticket"].map((label, i) => (
            <div
              key={label}
              className={i <= step ? "active" : ""}
              aria-current={i === step ? "step" : undefined}
            >
              <span>{i < step ? <Check /> : i + 1}</span>
              <b>{label}</b>
            </div>
          ))}
        </div>

        <h2
          ref={heading}
          tabIndex={-1}
          id="dl-booking-title"
          aria-live="polite"
        >
          {title}
        </h2>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={reducedMotion ? false : { opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, x: -12 }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
          >
            {step === 0 && (
              <>
                <p className="dl-booking-description">
                  Decide how you would like to visit.
                </p>

                <div className="dl-booking-options two">
                  {(["queue", "appointment"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={"dl-booking-option " + (type === m ? "selected" : "")}
                      aria-pressed={type === m}
                      onClick={() => setType(m)}
                    >
                      {m === "queue" ? <Ticket /> : <CalendarDays />}
                      <strong>{m === "queue" ? "Live queue" : "Book ahead"}</strong>
                      <span>{m === "queue" ? "Join the line today" : "Reserve a time"}</span>
                    </button>
                  ))}
                </div>

                <h3>Choose a business</h3>

                <div className="dl-booking-options">
                  {shops.map((s, i) => (
                    <button
                      key={s.name}
                      type="button"
                      className={"dl-booking-choice " + (index === i ? "selected" : "")}
                      aria-pressed={index === i}
                      onClick={() => chooseShop(i)}
                    >
                      <span className="dl-booking-choice-icon">
                        <Store />
                      </span>

                      <span className="dl-booking-choice-text">
                        <strong>{s.name}</strong>
                        <small><MapPin /> {s.area}</small>
                      </span>

                      {index === i && <CheckCircle2 />}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  className="dl-booking-primary"
                  onClick={() => setStep(1)}
                >
                  Continue <ArrowRight />
                </button>
              </>
            )}

            {step === 1 && (
              <>
                <p className="dl-booking-description">
                  Customize your visit to {shop.name}.
                </p>

                <h3>Select a service</h3>

                <div className="dl-booking-options">
                  {shop.services.map((s, i) => (
                    <button
                      key={s}
                      type="button"
                      className={"dl-booking-choice " + (service === i ? "selected" : "")}
                      aria-pressed={service === i}
                      onClick={() => setService(i)}
                    >
                      <span className="dl-booking-choice-icon">
                        <Scissors />
                      </span>
                      <strong>{s}</strong>
                      {service === i && <CheckCircle2 />}
                    </button>
                  ))}
                </div>

                <h3>Choose a professional</h3>

                <div className="dl-booking-options two">
                  {shop.team.map((name, i) => (
                    <button
                      key={name}
                      type="button"
                      className={"dl-booking-option " + (worker === i ? "selected" : "")}
                      aria-pressed={worker === i}
                      onClick={() => setWorker(i)}
                    >
                      <UserRound />
                      <strong>{name}</strong>
                      {worker === i && <CheckCircle2 />}
                    </button>
                  ))}
                </div>

                {queue ? (
                  <div className="dl-booking-info">
                    <Clock />
                    <span>
                      {shop.ahead} people ahead.
                      About {shop.ahead * 10} minutes.
                    </span>
                  </div>
                ) : (
                  <div className="dl-booking-dates">
                    <label>
                      Day
                      <select value={day} onChange={(e) => setDay(e.target.value)}>
                        {["Tomorrow", "In 2 days", "In 3 days"].map((d) => (
                          <option key={d}>{d}</option>
                        ))}
                      </select>
                    </label>

                    <label>
                      Accra time
                      <select value={time} onChange={(e) => setTime(e.target.value)}>
                        {["10:00", "11:30", "14:00", "16:30"].map((t) => (
                          <option key={t}>{t}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}

                <button
                  type="button"
                  className="dl-booking-primary"
                  onClick={() => {
                    setServed(0);
                    setStep(2);
                  }}
                >
                  {queue ? "Join demo queue" : "Preview appointment"}
                  <ArrowRight />
                </button>

                <button
                  type="button"
                  className="dl-booking-back"
                  onClick={() => setStep(0)}
                >
                  <ArrowLeft /> Back
                </button>
              </>
            )}

            {step === 2 && (
              <>
                <div className="dl-demo-ticket">
                  <div className="dl-demo-ticket-top">
                    <span>{queue ? "Your digital ticket" : "Appointment preview"}</span>
                    {queue ? <Ticket /> : <CalendarDays />}
                  </div>

                  <strong className="dl-demo-ticket-number">
                    {queue ? "A-025" : time}
                  </strong>

                  <div className="dl-demo-ticket-business">
                    <strong>{shop.name}</strong>
                    <span>{shop.area}</span>
                    <span>{shop.services[service]}</span>
                    <span>With {shop.team[worker]}</span>
                  </div>

                  {queue ? (
                    <>
                      <div className="dl-demo-ticket-metrics">
                        <div>
                          <span>People ahead</span>
                          <strong>{ahead}</strong>
                        </div>
                        <div>
                          <span>Estimated wait</span>
                          <strong>{ahead ? ahead * 10 + " min" : "Now"}</strong>
                        </div>
                      </div>

                      <div
                        className="dl-demo-progress"
                        role="progressbar"
                        aria-label="Queue progress"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(progress)}
                      >
                        <motion.div
                          initial={false}
                          animate={{ width: progress + "%" }}
                          transition={{ duration: reducedMotion ? 0 : 0.5 }}
                        />
                      </div>

                      <div className="dl-demo-status" aria-live="polite">
                        {ahead === 0 ? <CheckCircle2 /> : <Clock />}
                        {ahead === 0
                          ? "You're ready to be served."
                          : ahead === 1
                            ? "Get ready. You're next."
                            : "You're getting closer to your turn."}
                      </div>
                    </>
                  ) : (
                    <div className="dl-demo-status">
                      <CalendarDays />
                      {day} at {time}, Accra time
                    </div>
                  )}
                </div>

                {queue && ahead > 0 ? (
                  <button
                    type="button"
                    className="dl-booking-primary"
                    onClick={() => setServed((n) => Math.min(n + 1, shop.ahead))}
                  >
                    Simulate next customer <ArrowRight />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="dl-booking-primary"
                    onClick={close}
                  >
                    Finish demo <Check />
                  </button>
                )}

                <button
                  type="button"
                  className="dl-booking-back"
                  onClick={() => {
                    setServed(0);
                    setStep(1);
                  }}
                >
                  <ArrowLeft /> Change selection
                </button>
              </>
            )}
          </motion.div>
        </AnimatePresence>

        <p className="dl-booking-note">
          Sample data only. No booking is sent or saved.
        </p>
      </motion.div>
    </dialog>
  );
}