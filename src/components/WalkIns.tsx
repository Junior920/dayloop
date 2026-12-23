import { redirect } from "next/navigation";

import { client } from "@/lib/auth";

// COMPONENT PROPERTIES

type Props = Readonly<{
  shop: string;

  branches: {
    id: string;
  }[];

  issued?: string;
}>;

// ISSUE A WALK-IN OR REPLACEMENT TICKET

async function issue(shop: string, form: FormData) {
  "use server";

  const db = await client(true);

  const get = (key: string) => String(form.get(key) ?? "");

  const [service, worker, price] = get("choice").split("|");

  const { data, error } = await db.rpc("desk_ticket", {
    p_shop: shop,

    p_request: get("request"),

    p_service: service || null,

    p_worker: worker || null,

    p_price: Number(price || 0),

    p_name: get("name").trim(),

    p_phone: get("phone"),

    p_old: get("old") || null,
  });

  const result =
    error?.code === "DL003"
      ? "paused"
      : error || !data
        ? "failed"
        : String(data);

  redirect(
    "/dashboard?shop=" +
      encodeURIComponent(shop) +
      "&view=queue&issued=" +
      result,
  );
}

// FRONT DESK

export default async function WalkIns({ shop, branches, issued }: Props) {
  if (!branches.length) {
    return null;
  }

  const db = await client();

  // LOAD AVAILABLE SERVICES AND MISSED TICKETS

  const [options, missed] = await Promise.all([
    db
      .from("queue_options")
      .select("service_id,worker_id,price_pesewas,summary")
      .in(
        "branch_id",
        branches.map((branch) => branch.id),
      )
      .order("summary"),

    db
      .from("missed_today")
      .select("id,ticket_no,customer_name,summary")
      .eq("shop", shop)
      .order("ticket_no"),
  ]);

  const save = issue.bind(null, shop);

  const field =
    "mt-1 w-full min-w-0 rounded-xl border border-stone-400/50 bg-transparent p-3";

  const code = (number: number) => "A" + String(number).padStart(3, "0");

  return (
    <section
      className="
        mb-5 grid gap-4
        rounded-2xl
        border border-stone-400/30
        bg-[#F8FAFC] p-5
      "
    >
      {/* FRONT DESK HEADER */}

      <div
        className="
          flex flex-wrap
          items-center justify-between
          gap-2
        "
      >
        <b>Front desk</b>

        <a
          className="text-sm underline"
          href={"/dashboard?shop=" + shop + "&view=queue"}
        >
          Refresh desk
        </a>
      </div>

      {/* ERROR MESSAGE */}

      {issued === "paused" && (
        <p role="alert">Check your subscription to resume new tickets.</p>
      )}

      {issued === "failed" && (
        <p role="alert">
          Ticket unconfirmed. Check the live queue and availability before
          retrying.
        </p>
      )}

      {/* SUCCESS MESSAGE */}

      {issued && /^[1-9][0-9]*$/.test(issued) && (
        <output className="font-bold">
          Last ticket issued · {code(Number(issued))}
        </output>
      )}

      {/* REGISTER A WALK-IN */}

      <details className="min-w-0">
        <summary
          className="
            cursor-pointer font-semibold
          "
        >
          Add walk-in
        </summary>

        {options.error && <p>Couldn’t load services.</p>}

        {options.data?.length === 0 && (
          <p>No open queue with an eligible worker.</p>
        )}

        {!!options.data?.length && (
          <form
            action={save}
            className="
              mt-4 grid min-w-0 gap-4
            "
          >
            <input type="hidden" name="request" value={crypto.randomUUID()} />

            {/* SERVICE AND WORKER SELECTION */}

            <fieldset className="grid min-w-0 gap-2">
              <legend>Branch, service and worker</legend>

              {options.data.map((option) => (
                <label
                  key={option.service_id + option.worker_id}
                  className="
                    flex cursor-pointer
                    items-center gap-3
                    rounded-xl
                    border border-stone-400/40
                    p-3
                  "
                >
                  <input
                    type="radio"
                    name="choice"
                    required
                    className="accent-[#B9165D]"
                    value={[
                      option.service_id,
                      option.worker_id,
                      option.price_pesewas,
                    ].join("|")}
                  />

                  <span
                    className="
                      min-w-0 wrap-anywhere
                    "
                  >
                    {option.summary}

                    {" · GH₵"}

                    {(option.price_pesewas / 100).toFixed(2)}
                  </span>
                </label>
              ))}
            </fieldset>

            {/* CUSTOMER NAME */}

            <label>
              Customer name
              <input
                className={field}
                name="name"
                required
                minLength={2}
                maxLength={80}
                autoComplete="off"
              />
            </label>

            {/* CUSTOMER PHONE */}

            <label>
              Ghana phone number
              <input
                className={field}
                name="phone"
                type="tel"
                required
                autoComplete="off"
                placeholder="024 123 4567"
                maxLength={24}
                pattern="(0|[+]233) *[1-9]( *[0-9]){8}"
              />
            </label>

            <button className="btn accent">Issue ticket</button>
          </form>
        )}
      </details>

      {/* MISSED CUSTOMERS */}

      <details className="min-w-0">
        <summary
          className="
            cursor-pointer font-semibold
          "
        >
          Missed today
        </summary>

        {missed.error && <p>Couldn’t load missed tickets.</p>}

        {missed.data?.length === 0 && <p>No missed tickets to restore.</p>}

        {missed.data?.map((ticket) => (
          <form
            key={ticket.id}
            action={save}
            className="
              mt-4 grid gap-2
              border-t border-stone-400/30
              pt-3 wrap-anywhere
            "
          >
            <input type="hidden" name="request" value={crypto.randomUUID()} />

            <input type="hidden" name="old" value={ticket.id} />

            <b>
              {code(ticket.ticket_no)}
              {" · "}
              {ticket.customer_name}
            </b>

            <p>{ticket.summary}</p>

            <button className="btn outline">Rejoin at the back</button>
          </form>
        ))}
      </details>
    </section>
  );
}
