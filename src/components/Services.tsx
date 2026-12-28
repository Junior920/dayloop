import { SettingsSave, ServiceBrowser } from "./SettingsFields";
import "./owner-operations.css";
import { redirect } from "next/navigation";
import { client } from "@/lib/auth";

type Service = {
  id: string;
  name: string;
  price_pesewas: number;
  minutes: number;
  active: boolean;
};

type Branch = {
  id: string;
  name: string;
  services: Service[];
};

async function save(shop: string, branch: string, id: string, form: FormData) {
  "use server";

  const db = await client(true);

  if (!(await db.auth.getUser()).data.user) {
    redirect("/sign-in");
  }

  const back = "/dashboard?shop=" + encodeURIComponent(shop) + "&service=";

  const name = String(form.get("name") ?? "").trim();

  const price = String(form.get("price") ?? "");

  const minutes = Number(form.get("minutes"));

  const price_pesewas = Math.round(Number(price) * 100);

  if (
    name.length < 2 ||
    name.length > 80 ||
    !/^\d+(\.\d{1,2})?$/.test(price) ||
    price_pesewas > 2147483647 ||
    !Number.isInteger(minutes) ||
    minutes < 1 ||
    minutes > 1440
  ) {
    redirect(back + "invalid#services");
  }

  const values = {
    name,
    price_pesewas,
    minutes,
    active: form.has("active"),
  };

  const table = db.from("services");

  const query = id
    ? table.update(values).eq("id", id).eq("branch_id", branch)
    : table.insert({
        ...values,
        branch_id: branch,
      });

  const { error } = await query.select("id").single();

  const result =
    error?.code === "23505" ? "duplicate" : error ? "failed" : "saved";

  redirect(back + result + "#services");
}

function Editor({
  shop,
  branch,
  item,
}: {
  shop: string;
  branch: string;
  item?: Service;
}) {
  const input = "mt-1 w-full rounded-xl border border-stone-400 bg-white p-3";

  return (
    <details data-op11-service={item ? (item.active ? "active" : "paused") : "new"} className="dlEditor" data-active={item?.active}>
      <summary className="flex flex-wrap items-center justify-between gap-2">
        <span className="wrap-anywhere">{item?.name ?? "Add a service"}</span>

        {item && (
          <span className="w29Facts">
            <b>GH₵{(item.price_pesewas / 100).toFixed(2)}</b>
            <span>{item.minutes} min</span>
            <span className="w29State">{item.active ? "Active" : "Paused"}</span>
          </span>
        )}
      </summary>

      <form
        action={save.bind(null, shop, branch, item?.id ?? "")}
        className="mt-4 grid gap-4 lg:grid-cols-2"
      >
        <label className="lg:col-span-2">
          Service name
          <input
            className={input}
            name="name"
            defaultValue={item?.name}
            placeholder="Haircut and beard trim"
            minLength={2}
            maxLength={80}
            required
          />
        </label>

        <label>
          Price (GH₵)
          <input inputMode="decimal"
            className={input}
            name="price"
            type="number"
            min="0"
            step="0.01"
            defaultValue={item ? item.price_pesewas / 100 : ""}
            required
          />
        </label>

        <label>
          Duration (minutes)
          <input inputMode="numeric"
            className={input}
            name="minutes"
            type="number"
            min="1"
            max="1440"
            defaultValue={item?.minutes}
            required
          />
        </label>

        <label className="flex items-center gap-2">
          <input
            name="active"
            type="checkbox"
            defaultChecked={item?.active ?? true}
          />
          Active service
        </label>

        <SettingsSave label="Save service" />
      </form>
    </details>
  );
}

export default function Services({
  initialFilter = "all",
  shop,
  branches,
  status,
}: {
  shop: string;
  initialFilter?: "all" | "active" | "paused";
  branches: Branch[];
  status?: string;
}) {
  return (
    <section
      id="services"
      className="mt-6 rounded-3xl border border-[#E2E7F0] bg-[#F8FAFC] p-6"
    >
      <div className="w29Head d70ServicesHead">
        <h2>Services &amp; pricing</h2>
        <a href={"/dashboard?shop=" + shop + "&view=branches"}>Manage branches</a>
      </div>
      <p className="w29Hint">{branches.length ? "Choose a branch to review prices, duration and availability." :
        "Add a branch before creating your first service."}</p>

      <div role="status" className="text-[#B9165D]">
        {status === "saved" && "Service saved."}

        {status === "duplicate" && "This branch already offers that service."}

        {status === "invalid" && "Check the name, price and duration."}

        {status === "failed" && "Couldn’t save this service."}
      </div>

      {branches.length > 1 && (
        <nav className="d70Locations" aria-label="Jump to a branch">
          {branches.map(b => <a key={b.id} href={"#services-" + b.id}>{b.name}</a>)}
        </nav>
      )}
      {branches.map((b) => (
        <div key={b.id} className="w29Location" id={"services-" + b.id}>
          <h3 className="d70LocationTitle">{b.name}</h3>

          <p className="op11Counts">
            {b.services.length ? (
              <>
                <span>{b.services.filter(service => service.active).length} active</span>
                <span>{b.services.filter(service => !service.active).length} paused</span>
              </>
            ) : "Add the first service for this branch."}
          </p>
          <div className="dpServices w29New">
            <Editor shop={shop} branch={b.id} />
          </div>
          {b.services.length > 0 && (
            <ServiceBrowser key={initialFilter} initialFilter={initialFilter} branch={b.name} items={b.services.map(service => ({
              id: service.id, name: service.name, active: service.active,
              editor: <Editor key={service.id} shop={shop} branch={b.id} item={service} />,
            }))} />
          )}
        </div>
      ))}
    </section>
  );
}
