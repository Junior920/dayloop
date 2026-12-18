"use client";

import { useRef, useState } from "react";

type Option = {
  service_id: string;
  worker_id: string;
  price_pesewas: number;
  summary: string;
};

type Props = {
  options: Option[];
  save: (form: FormData) => Promise<string>;
};

export default function WalkInForm({ options, save }: Props) {
  const [names, setNames] = useState([""]);
  const [choice, setChoice] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const request = useRef("");

  const field = "w-full rounded-xl border border-stone-400 bg-transparent p-3";

  const price = Number(choice.split("|")[2] || 0);

  // ISSUE CUSTOMER TICKETS

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (busy) return;

    const form = new FormData(event.currentTarget);

    request.current ||= crypto.randomUUID();

    form.set("request", request.current);

    setBusy(true);

    try {
      const result = await save(form);

      setMessage(result);

      if (
        result.startsWith("Tickets issued") ||
        result.startsWith("Already submitted")
      ) {
        request.current = "";

        setNames([""]);
        setPhone("");
        setChoice("");
      }
    } catch {
      setMessage("Check the live queue before retrying.");
    } finally {
      setBusy(false);
    }
  }

  // REGISTRATION FORM

  return (
    <details
      className="
        rounded-2xl border
        border-current/20 p-4
      "
    >
      <summary className="cursor-pointer font-bold">
        Add walk-in or family
      </summary>

      <form onSubmit={submit} onChange={() => setMessage("")}>
        <fieldset disabled={busy} className="mt-4 grid min-w-0 gap-3">
          {/* SERVICE AND WORKER */}

          <label>
            Service and worker for everyone
            <select
              name="choice"
              required
              className={field}
              value={choice}
              onChange={(event) => setChoice(event.target.value)}
            >
              <option value="">Choose a service and worker</option>

              {options.map((option) => (
                <option
                  key={option.service_id + option.worker_id}
                  value={[
                    option.service_id,
                    option.worker_id,
                    option.price_pesewas,
                  ].join("|")}
                >
                  {option.summary}
                  {" · GH₵"}
                  {(option.price_pesewas / 100).toFixed(2)}
                </option>
              ))}
            </select>
          </label>

          {/* CUSTOMER NAMES */}

          {names.map((name, index) => (
            <label key={index}>
              Person {index + 1}
              <input
                name="name"
                required
                minLength={2}
                maxLength={80}
                value={name}
                className={field}
                autoComplete="off"
                onChange={(event) =>
                  setNames(
                    names.map((current, position) =>
                      index === position ? event.target.value : current,
                    ),
                  )
                }
              />
            </label>
          ))}

          {/* ADD ANOTHER PERSON */}

          {names.length < 10 && (
            <button
              type="button"
              className="underline"
              onClick={() => setNames([...names, ""])}
            >
              + Add another person
            </button>
          )}

          {/* REMOVE LAST PERSON */}

          {names.length > 1 && (
            <button
              type="button"
              className="underline"
              onClick={() => setNames(names.slice(0, -1))}
            >
              Remove last person
            </button>
          )}

          {/* CONTACT NUMBER */}

          <label>
            Shared Ghana phone number
            <input
              type="tel"
              name="phone"
              required
              maxLength={24}
              className={field}
              placeholder="024 123 4567"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
          </label>

          {/* TOTAL SERVICE COST */}

          {choice && (
            <output>
              Total · GH₵
              {((price * names.length) / 100).toFixed(2)}
            </output>
          )}

          {/* SUBMIT */}

          <button className="btn accent">
            {busy ? "Issuing…" : "Issue tickets"}
          </button>
        </fieldset>

        <p role="status">{message}</p>
      </form>
    </details>
  );
}
