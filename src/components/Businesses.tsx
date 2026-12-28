import "./visit-pass.css";
import { Store, MapPin, ArrowUpRight } from "lucide-react";
import { redirect } from "next/navigation";
import { client } from "@/lib/auth";

async function register(form: FormData) {
  "use server";

  const db = await client(true);

  if (!(await db.auth.getUser()).data.user) {
    redirect("/sign-in");
  }

  const { error } = await db.rpc("register_shop", {
    shop_name: String(form.get("shop") ?? "").trim(),
    branch_name: String(form.get("branch") ?? "").trim(),
  });

  if (error?.code === "23505") {
    redirect("/account?view=business&shop=duplicate");
  }

  if (error) {
    redirect("/account?view=business&shop=failed");
  }

  redirect("/account?view=business&shop=saved");
}

export default async function Businesses({ status }: { status?: string }) {
  const db = await client();

  const { data: { user } } = await db.auth.getUser();

  if (!user) {
    redirect("/sign-in");
  }

  const { data, error } = await db
    .from("businesses")
    .select("id, name, branches(name)")
    .eq("owner_id", user.id)
    .order("created_at");

  if (error) {
    return <p role="alert">Couldn’t load your businesses.</p>;
  }

  return (
    <div className="vpWorkspace">
      <h3>My businesses ({data.length})</h3>

      <div className="dla-business-list">
        {data.map((shop) => (
          <article key={shop.id} className="dla-business-item">
            <div className="dla-business-identity">
              <span className="dla-business-symbol">
                <Store size={24} />
              </span>
              <div>
                <strong>{shop.name}</strong>
                <small>
                  {shop.branches.length}{" "}
                  {shop.branches.length === 1 ? "branch" : "branches"}
                </small>
              </div>
            </div>

            <p className="dla-business-location">
              <MapPin size={16} />
              {shop.branches.map((b) => b.name).join(" · ") || "No branches yet"}
            </p>

            <a
              className="dla-business-open"
              href={"/dashboard?shop=" + encodeURIComponent(shop.id)}
            >
              Open dashboard
              <ArrowUpRight size={18} />
            </a>
            <div className="vpShortcuts">
              <a href={"/dashboard?shop=" + encodeURIComponent(shop.id) + "&view=bookings"}>Bookings</a>
              <a href={"/dashboard?shop=" + encodeURIComponent(shop.id) + "&view=queue"}>Live queue</a>
            </div>
          </article>
        ))}

        {!data.length && (
          <p>Register your business and first branch to start setting up services.</p>
        )}
      </div>

{status === "saved" && (
        <p role="status">Business and first branch saved.</p>
      )}

      {status === "duplicate" && (
        <p role="alert">You already registered that name.</p>
      )}

      {status === "failed" && (
        <p role="alert">Check both names and try again.</p>
      )}

      <details open={!data.length || status === "failed" || status === "duplicate"}>
        <summary>Register a business</summary>
        <p className="v80RegistrationHelp">Start with your business name and first location. You can add services and invite staff from the dashboard.</p>

        <form action={register}>
          <label>
            Business name
            <input
              name="shop"
              autoComplete="organization" placeholder="Your business name"
              required
              minLength={2}
              maxLength={80}
            />
          </label>

          <label>
            First branch
            <input
              name="branch"
              placeholder="Osu, Accra"
              required
              minLength={2}
              maxLength={80}
            />
          </label>

          <button className="btn accent">Save business</button>
        </form>
      </details>
    </div>
  );
}
