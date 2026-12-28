import BookingContent from "@/components/BookingContent";
import VerifyTestPayment from "@/components/VerifyTestPayment";
import Subscription from "@/components/Subscription";
import VisitSummary from "@/components/VisitSummary";
import OwnerActivity from "@/components/OwnerActivity";
import BranchStaff from "@/components/BranchStaff";
import WalkIns from "@/components/WalkIns";
import OwnerQueue from "@/components/OwnerQueue";
import QueueControl from "@/components/QueueControl";
import { revalidatePath } from "next/cache";
import Publish from "@/components/Publish";
import Workers from "@/components/Workers";
import WorkspaceInbox from "@/components/WorkspaceInbox";
import WorkspaceHeader from "@/components/WorkspaceHeader";
import OwnerPanel from "@/components/OwnerPanel";
import Profile from "@/components/Profile";
import Services from "@/components/Services";

import Link from "next/link";
import { redirect } from "next/navigation";
import { MapPin, Plus } from "lucide-react";

import { client, currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

// ADD A NEW BRANCH

// LOAD TODAY'S BUSINESS QUEUE

async function loadQueue(shop: string) {
  "use server";

  const db = await client(true);

  const { data, error } = await db.rpc("owner_queue", {
    p_shop: shop,
  });

  return error ? null : data;
}

async function setQueue(id: string, open: boolean) {
  "use server";

  const db = await client(true);

  const { data, error } = await db.rpc("set_branch_queue", {
    p_branch: id,
    p_open: open,
  });

  if (error || data !== true) {
    return false;
  }

  revalidatePath("/dashboard");

  return true;
}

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

  if (error?.code === "DL001") {
    redirect(path + "&result=plan");
  }

  if (error?.code === "DL002") {
    redirect(path + "&result=limit");
  }

  if (error?.code === "23505") {
    redirect(path + "&result=duplicate");
  }

  redirect(path + (error ? "&result=failed" : "&result=saved"));
}

// BUSINESS OWNER DASHBOARD

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{
    msg?: string;
    q?: string;
    branch?: string;
    availability?: string;
    visitDay?: string;
    status?: string;
    trial?: string;
    checkout?: string;
    reference?: string;
    shop?: string;
    result?: string;
    service?: string;
    profile?: string;
    worker?: string;
    listing?: string;
    issued?: string;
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
    listing,
    issued,
    trial,
    checkout,
    reference,
    msg,
    q,
    branch,
    visitDay,
    availability,
    status,
    view: tab,
  } = await searchParams;

  const db = await client();

  // LOAD BUSINESSES OWNED BY THE SIGNED-IN USER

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
        queue_open_date,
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

  // SELECT CURRENT BUSINESS

  const active = shop ? data.find((business) => business.id === shop) : data[0];

  if (!active) {
    redirect("/dashboard");
  }

  // BUSINESS SUSPENSION STATUS

  const { data: businessAccess, error: accessError } = await db.rpc(
    "owner_business_access",
    {
      p_business: active.id,
    },
  );

  const accessUnknown =
    Boolean(accessError) || typeof businessAccess?.suspended !== "boolean";

  const suspended = businessAccess?.suspended === true;

  const restricted = suspended || accessUnknown;

  const suspensionEnd =
    suspended && businessAccess?.ends_at
      ? new Date(businessAccess.ends_at).toLocaleString("en-GB", {
          timeZone: "Africa/Accra",
          dateStyle: "medium",
          timeStyle: "short",
        })
      : null;

  // BRANCH STATUS MESSAGES

  const messages = new Map([
    ["saved", "Branch saved."],

    ["duplicate", "You already have a branch with this name."],

    ["invalid", "Enter 2–80 characters."],

    ["plan", "Check your subscription before adding a branch."],

    ["limit", "Branch limit reached. Check your subscription."],

    ["failed", "Couldn’t save this branch. Please try again."],
  ]);

  // DASHBOARD NAVIGATION

  const view = profile
    ? "profile"
    : service
      ? "services"
      : result
        ? "branches"
        : tab === "profile" ||
            tab === "branches" ||
            tab === "services" ||
            tab === "workers" ||
            tab === "notifications" ||
            tab === "subscription" ||
            tab === "bookings" ||
            tab === "queue"
          ? tab
          : "overview";

  // BUSINESS LOGO AND COVER PHOTO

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
      topBar={<WorkspaceHeader user={user} workspace={active.name}
        inboxHref={"/dashboard?shop=" + encodeURIComponent(active.id) + "&view=notifications"}
        homeHref={"/dashboard?shop=" + encodeURIComponent(active.id) + "&view=overview"} />}
      suspended={suspended}
      suspensionEnd={suspensionEnd}
      accessUnknown={accessUnknown}
      cover={cover}
      logo={logo}
      shop={active}
      shops={data.map(({ id, name }) => ({
        id,
        name,
      }))}
      view={view}
    >
      {view === "notifications" && (
        <WorkspaceInbox back={"/dashboard?shop=" + encodeURIComponent(active.id) + "&view=overview"}
          label="Back to overview" />
      )}

      {/* BUSINESS SUBSCRIPTION */}

      {view === "subscription" && (
        <>
          {/* VERIFY PAYSTACK PAYMENT */}

          {checkout === "returned" && (
            <VerifyTestPayment shop={active.id} reference={reference} />
          )}

          {/* SUBSCRIPTION DASHBOARD */}

          <Subscription
            shop={active.id}
            name={active.name}
            trial={trial}
            checkout={checkout === "returned" ? undefined : checkout}
          />
        </>
      )}

      {/* BUSINESS ANALYTICS */}

      {view === "overview" && (
        <VisitSummary shop={active.id} branches={active.branches} />
      )}
      {/* BUSINESS APPOINTMENTS */}

      {view === "bookings" && (
        <BookingContent
          ownerShop={active.id}
          searchParams={Promise.resolve({
            msg: msg ?? "",
            q: typeof q === "string" ? q : "",
            branch: typeof branch === "string" ? branch : "",
            visitDay: typeof visitDay === "string" ? visitDay : "",
status: typeof status === "string" ? status : "all",
          })}
        />
      )}

      {/* LIVE QUEUE MANAGEMENT */}

      {view === "queue" && (
        <>
          {!restricted && (
            <section id="walk-in" aria-label="Walk-in tickets" tabIndex={-1}>
              <a className="w39Skip" href="#live-desk">Skip to current tickets ↓</a>
              <WalkIns shop={active.id} branches={active.branches} issued={issued} />
            </section>
          )}

          <OwnerQueue
            key={active.id + (issued ?? "")}
            branches={active.branches.map(({ id, name }) => ({
              id,
              name,
            }))}
            loadAction={loadQueue.bind(null, active.id)}
          />
        </>
      )}

      {/* PUBLIC PROFILE MANAGEMENT */}

      {view === "profile" &&
        (restricted ? (
          <section
            className="
        mb-5 rounded-2xl
        border border-amber-500/30
        bg-amber-500/5 p-5
      "
          >
            <strong>Customer discovery unavailable</strong>

            <p className="mt-2 text-sm">
              {suspended
                ? "Your public listing is hidden while this business is suspended."
                : "We could not verify your business access. Refresh to try again."}
            </p>
          </section>
        ) : (
          <Publish id={active.id} status={listing} />
        ))}

      {/* BUSINESS PROFILE */}

      {view === "profile" && <Profile shop={active} status={profile} />}

      {/* BRANCH MANAGEMENT */}

      {view === "branches" && (
        <div
          id="branches"
          className="
            rounded-3xl
            border border-[#E2E7F0]
            bg-[#F8FAFC] p-6
          "
        >
          <div className="w29Head">
            <h2>Locations ({active.branches.length})</h2>
            <a href="#branch">Add a branch</a>
          </div>
          <p className="w29Hint">{active.branches.length
            ? "Manage each location’s queue. Open queues close at midnight GMT."
            : "Add a location to start offering services."}</p>

          <div className="dlBranchGrid d70Branches">
          {active.branches.map((branch) => (
            <div
              key={branch.id} data-branch-card=""
              className="
                flex items-center gap-3
                border-b border-[#E2E7F0]
                py-5 break-words
              "
            >
              <MapPin
                className="
                  shrink-0 text-[#B9165D]
                "
              />

              <QueueControl
                restricted={restricted}
                branch={branch}
                today={new Date().toISOString().slice(0, 10)}
                saveAction={setQueue}
              />
              <Link className="w29ServiceLink"
                href={"/dashboard?shop=" + active.id + "&view=services#services-" + branch.id}>
                <span>{branch.services.filter((service: { active: boolean }) => service.active).length} of {branch.services.length} {branch.services.length === 1 ? "service active" : "services active"}</span>
                <strong>Services →</strong>
              </Link>
            </div>
          ))}
          </div>
          {/* ADD BRANCH FORM */}

          <form
            key={"add-branch-" + active.id}
            action={addBranch}
            className="dlBranchCreate d70NewBranch"
          >
            <input type="hidden" name="shop" value={active.id} />

            <label htmlFor="branch">Branch name or location</label>

            <div
              className="
                mt-2 flex flex-col
                lg:flex-row gap-3
              "
            >
              <input
                id="branch"
                name="name"
                required
                minLength={2}
                maxLength={80}
                placeholder="East Legon, Accra"
                className="
                  min-w-0 flex-1
                  rounded-xl border
                  border-stone-400 p-3
                "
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
          {/* OWNER ACTIVITY HISTORY */}

          <OwnerActivity
            key={"history-" + active.id}
            shop={active.id}
            branches={active.branches.map(({ id, name }) => ({
              id,
              name,
            }))}
          />

          <BranchStaff
            key={active.id}
            shop={active.id}
            branches={active.branches}
          />
        </div>
      )}

      {/* SERVICES AND PRICING */}

      {view === "services" && (
        <Services
          shop={active.id}
          branches={active.branches}
          initialFilter={availability === "active" || availability === "paused" ? availability : "all"}
          status={service}
        />
      )}

      {/* WORKER MANAGEMENT */}

      {view === "workers" && (
        <Workers shop={active.id} branches={active.branches} status={worker} />
      )}
    </OwnerPanel>
  );
}
