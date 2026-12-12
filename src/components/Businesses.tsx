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
    redirect("/account?shop=duplicate");
  }

  if (error) {
    redirect("/account?shop=failed");
  }

  redirect("/account?shop=saved");
}

export default async function Businesses({ status }: { status?: string }) {
  const db = await client();

  const { data, error } = await db
    .from("businesses")
    .select("id, name, branches(name)")
    .order("created_at");

  if (error) {
    return <p role="alert">Couldn’t load your businesses.</p>;
  }

  return (
    <div>
      <h3>My businesses</h3>

      {data.length > 0 && (
        <a className="btn solid" href="/dashboard">
          Open dashboard →
        </a>
      )}

      {data.map((shop) => (
        <p key={shop.id}>
          <strong>{shop.name}</strong>
          {" · "}
          {shop.branches.map((b) => b.name).join(", ")}
        </p>
      ))}

      {status === "saved" && (
        <p role="status">Business and first branch saved.</p>
      )}

      {status === "duplicate" && (
        <p role="alert">You already registered that name.</p>
      )}

      {status === "failed" && (
        <p role="alert">Check both names and try again.</p>
      )}

      <details open={!data.length || status === "failed"}>
        <summary>Register a business</summary>

        <form action={register}>
          <label>
            Business name
            <input
              name="shop"
              placeholder="Sunday Barbers"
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
