import { useRef, useState } from "react";
import { ArrowRight, Check, X, CalendarDays, Ticket } from "lucide-react";
import { motion } from "motion/react";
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
  const [index, select] = useState(shopIndex);
  const [type, setType] = useState(mode);
  const [worker, setWorker] = useState(0);
  const [service, setService] = useState(0);
  const [time, setTime] = useState("10:00");
  const [day, setDay] = useState("Tomorrow");
  const [stage, setStage] = useState(0);
  const shop = shops[index],
    queue = type === "queue";
  const ahead = Math.max(0, shop.ahead - stage + 1);
  const title =
    stage === 0
      ? "Choose your visit"
      : !queue
        ? "Appointment preview"
        : ahead === 0
          ? "It’s your turn!"
          : ahead === 1
            ? "You’re next!"
            : "Your place in line";
  return (
    <dialog
      ref={(node) => {
        dialog.current = node;
        if (node && !node.open) node.showModal();
      }}
      onCancel={close}
      aria-labelledby="title"
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="inside">
        <button className="close" aria-label="Close demo" onClick={close}>
          <X />
        </button>
        <small>DAYLOOP / DEMO</small>
        <h2 id="title" aria-live="polite">
          {title}
        </h2>
        {!stage ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setStage(1);
            }}
          >
            <div className="tabs">
              {(["queue", "appointment"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={m === type}
                  onClick={() => setType(m)}
                >
                  {m === "queue" ? <Ticket /> : <CalendarDays />}
                  {m === "queue" ? "Live queue" : "Book ahead"}
                </button>
              ))}
            </div>
            <label>
              Business
              <select
                value={index}
                onChange={(e) => {
                  select(+e.target.value);
                  setWorker(0);
                  setService(0);
                }}
              >
                {shops.map((s, i) => (
                  <option key={s.name} value={i}>
                    {s.name} · {s.area}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Service
              <select
                value={service}
                onChange={(e) => setService(+e.target.value)}
              >
                {shop.services.map((s, i) => (
                  <option key={s} value={i}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Choose a professional
              <select
                value={worker}
                onChange={(e) => setWorker(+e.target.value)}
              >
                {shop.team.map((s, i) => (
                  <option key={s} value={i}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            {queue ? (
              <p>
                {shop.ahead} ahead · About {shop.ahead * 10} minutes
              </p>
            ) : (
              <div className="times">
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
                  <select
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                  >
                    {["10:00", "11:30", "14:00", "16:30"].map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            <button className="btn solid">
              {queue ? "Join demo queue" : "Preview appointment"} <ArrowRight />
            </button>
          </form>
        ) : (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <div className="receipt">
              {shop.name}
              <strong>{queue ? "#25" : day + " · " + time}</strong>
              {shop.services[service]} with {shop.team[worker]}
            </div>
            {queue ? (
              <div aria-live="polite">
                <p>
                  {ahead
                    ? ahead + " ahead · About " + ahead * 10 + " min"
                    : "Now serving #25"}
                </p>
                <progress max={shop.ahead + 1} value={stage} />
              </div>
            ) : (
              <p>
                <Check className="inline" /> Sample time selected in Accra time.
              </p>
            )}
            {queue && ahead > 0 ? (
              <button className="btn solid" onClick={() => setStage(stage + 1)}>
                Simulate next customer <ArrowRight />
              </button>
            ) : (
              <button className="btn solid" onClick={close}>
                Finish demo
              </button>
            )}
            <button className="reset" onClick={() => setStage(0)}>
              Change selection
            </button>
          </motion.div>
        )}
        <p className="note">Sample data only. No booking is sent or saved.</p>
      </div>
    </dialog>
  );
}
