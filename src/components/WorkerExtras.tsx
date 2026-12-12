import WeeklyHours from "./WeeklyHours";
import Image from "next/image";
import { redirect } from "next/navigation";
import { client } from "@/lib/auth";
import ShopPhoto from "./ShopPhoto";

// SAVE WEEKLY WORKING HOURS

async function saveHours(id: string, form: FormData) {
  "use server";

  const db = await client(true);

  if (!(await db.auth.getUser()).data.user) {
    return false;
  }

  const rows = Array.from({ length: 7 }, (_, i) => {
    const on = form.has("on" + i);

    const read = (j: number) => (on ? String(form.get(i + "-" + j) ?? "") : "");

    return {
      worker_id: id,
      weekday: i + 1,
      opens: on ? read(0) : null,
      closes: on ? read(1) : null,
      pause_from: read(2) || null,
      pause_to: read(3) || null,
    };
  });

  const { error } = await db.from("worker_hours").upsert(rows, {
    onConflict: "worker_id,weekday",
  });

  return !error;
}

// UPLOAD WORKER PHOTOGRAPH

async function upload(id: string, form: FormData) {
  "use server";

  const db = await client(true);

  const file = form.get("photo");

  if (
    !(file instanceof File) ||
    file.type !== "image/webp" ||
    !file.size ||
    file.size > 800000
  ) {
    return false;
  }

  const { error } = await db.storage
    .from("shop-images")
    .upload("workers/" + id + ".webp", file, {
      upsert: true,
      cacheControl: "0",
    });

  return !error;
}

// ASSIGN SERVICES TO WORKERS

async function assign(shop: string, id: string, form: FormData) {
  "use server";

  const db = await client(true);

  if (!(await db.auth.getUser()).data.user) {
    redirect("/sign-in");
  }

  const { error } = await db.rpc("assign_services", {
    p_worker: id,
    p_services: form.getAll("service").map(String),
  });

  redirect(
    "/dashboard?shop=" +
      encodeURIComponent(shop) +
      "&view=workers&worker=" +
      (error ? "assignmentFailed" : "assigned"),
  );
}

// SERVICE TYPE

export type ServiceOption = {
  id: string;
  name: string;
  active: boolean;
  price_pesewas: number;
  minutes: number;
};

// MAIN WORKER COMPONENT

export default async function WorkerExtras({
  shop,
  id,
  services,
  selected,
}: {
  shop: string;
  id: string;
  services: ServiceOption[];
  selected: string[];
}) {
  const db = await client();

  // Load the worker's weekly schedule

  const hours = await db
    .from("worker_hours")
    .select("weekday, opens, closes, pause_from, pause_to")
    .eq("worker_id", id);

  // Load the worker's photograph

  const { data } = await db.storage
    .from("shop-images")
    .createSignedUrl("workers/" + id + ".webp", 3600);

  return (
    <div
      className="
        mt-6 grid gap-5
        border-t border-stone-400/30
        pt-5
      "
    >
      {/* WORKER PHOTOGRAPH */}

      <div className="flex flex-wrap items-center gap-4">
        {data?.signedUrl && (
          <Image
            src={data.signedUrl}
            unoptimized
            width={72}
            height={72}
            alt="Worker portrait"
            className="
              size-18 rounded-full
              object-cover
            "
          />
        )}

        <div className="min-w-0 max-w-full">
          <ShopPhoto
            label="Worker photo · saves immediately"
            upload={upload.bind(null, id)}
          />
        </div>
      </div>

      {/* SERVICE ASSIGNMENTS */}

      <form action={assign.bind(null, shop, id)} className="grid gap-3">
        <strong>Services at this branch</strong>

        {services.map((service) => (
          <label
            key={service.id}
            className="
              flex items-center
              gap-3 text-sm
            "
          >
            <input
              type="checkbox"
              name="service"
              value={service.id}
              defaultChecked={selected.includes(service.id)}
            />

            <span className="wrap-anywhere">
              {service.name}
              {" · GH₵"}
              {(service.price_pesewas / 100).toFixed(2)}
              {" · "}
              {service.minutes} min
              {!service.active && " · Paused"}
            </span>
          </label>
        ))}

        {services.length ? (
          <button className="btn accent">Save services</button>
        ) : (
          <p>Add services to this branch first.</p>
        )}
      </form>

      {/* WEEKLY WORKING HOURS */}

      {hours.error ? (
        <p role="alert">Couldn’t load weekly hours. Please refresh.</p>
      ) : (
        <WeeklyHours initial={hours.data} save={saveHours.bind(null, id)} />
      )}
    </div>
  );
}
