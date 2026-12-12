import Workers from "@/components/Workers";
import OwnerPanel from "@/components/OwnerPanel";
import Profile from "@/components/Profile";
import Services from "@/components/Services";

import Link from "next/link";
import { redirect } from "next/navigation";
import { MapPin, Plus } from "lucide-react";

import { client, currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

async function addBranch(form: FormData) {
  "use server";

  const db = await client(true);

  if (!(await db.auth.getUser()).data.user) {
    redirect("/sign-in");
  }

  const business_id = String(form.get("shop"));

  const name = String(form.get("name") ?? "").trim();

  const path = "/dashboard?shop=" + encodeURIComponent(business_id);

  if (name.length < 2 || name.length > 80) {
    redirect(path + "&result=invalid");
  }

  const { error } = await db.from("branches").insert({
    business_id,
    name,
  });

  if (error?.code === "23505") {
    redirect(path + "&result=duplicate");
  }

  redirect(path + (error ? "&result=failed" : "&result=saved"));
}

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{
    shop?: string;
    result?: string;
    service?: string;
    profile?: string;
    worker?: string;
    view?: string;
  }>;
}) {
  const user = await currentUser();

  if (!user) {
    redirect("/sign-in");
  }

  const {
    shop,
    result,
    service,
    profile,
    worker,
    view: tab,
  } = await searchParams;

  const db = await client();

  const { data, error } = await db
    .from("businesses")
    .select(
      `
      id,
      name,
      category,
      phone,
      description,
      branches(
        id,
        name,
        services(
          id,
          name,
          price_pesewas,
          minutes,
          active
        )
      )
    `,
    )
    .eq("owner_id", user.id)
    .order("created_at");

  if (error) {
    return (
      <div className="p-8">
        Couldn’t load businesses. <Link href="/account">Back to account</Link>
      </div>
    );
  }

  if (!data.length) {
    redirect("/account");
  }

  const active = shop ? data.find((b) => b.id === shop) : data[0];

  if (!active) {
    redirect("/dashboard");
  }

  const messages = new Map([
    ["saved", "Branch saved."],
    ["duplicate", "You already have a branch with this name."],
    ["invalid", "Enter 2–80 characters."],
    ["failed", "Couldn’t save this branch. Please try again."],
  ]);

  const view = profile
    ? "profile"
    : service
      ? "services"
      : result
        ? "branches"
        : tab === "profile" ||
            tab === "branches" ||
            tab === "services" ||
            tab === "workers"
          ? tab
          : "overview";

  const media = db.storage.from("shop-images");

  const photo = async (kind: string) =>
    (await media.createSignedUrl(active.id + "/" + kind + ".webp", 3600)).data
      ?.signedUrl;

  const [cover, logo] =
    view === "overview"
      ? await Promise.all([photo("cover"), photo("logo")])
      : [];
  return (
    <OwnerPanel
      cover={cover}
      logo={logo}
      shop={active}
      shops={data.map(({ id, name }) => ({
        id,
        name,
      }))}
      view={view}
    >
      {view === "profile" && <Profile shop={active} status={profile} />}

      {view === "branches" && (
        <div
          id="branches"
          className="rounded-3xl border border-[#e9dfcf] bg-[#fffcf7] p-6"
        >
          <strong className="text-xl">Branch directory</strong>

          {active.branches.map((b) => (
            <div
              key={b.id}
              className="flex items-center gap-3 border-b border-[#e9dfcf] py-5 break-words"
            >
              <MapPin className="shrink-0 text-[#a83d13]" />

              <span className="min-w-0 wrap-anywhere">{b.name}</span>
            </div>
          ))}

          <form key={active.id} action={addBranch} className="mt-7">
            <input type="hidden" name="shop" value={active.id} />

            <label htmlFor="branch">New branch name</label>

            <div className="mt-2 flex flex-col lg:flex-row gap-3">
              <input
                id="branch"
                name="name"
                required
                minLength={2}
                maxLength={80}
                placeholder="East Legon, Accra"
                className="min-w-0 flex-1 rounded-xl border border-stone-400 p-3"
              />

              <button className="btn accent">
                <Plus />
                Add branch
              </button>
            </div>

            <div role="status" className="mt-3">
              {messages.get(result ?? "")}
            </div>
          </form>
        </div>
      )}

      {view === "services" && (
        <Services
          shop={active.id}
          branches={active.branches}
          status={service}
        />
      )}
      {view === "workers" && (
        <Workers shop={active.id} branches={active.branches} status={worker} />
      )}
    </OwnerPanel>
  );
}
