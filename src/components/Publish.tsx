import CopyListing from "./CopyListing";
import { client } from "@/lib/auth";
import { redirect } from "next/navigation";

async function change(id: string, form: FormData) {
  "use server";

  const db = await client(true);

  const user = (await db.auth.getUser()).data.user;

  if (!user) {
    redirect("/sign-in");
  }

  const slug = form.get("hide") ? null : String(form.get("slug") ?? "").trim();

  const { error } = await db
    .from("businesses")
    .update({
      public_slug: slug,
    })
    .eq("id", id)
    .eq("owner_id", user.id)
    .select("id")
    .single();

  redirect(
    "/dashboard?shop=" +
      encodeURIComponent(id) +
      "&view=profile&listing=" +
      (error?.code === "23505" ? "taken" : error ? "failed" : "saved"),
  );
}

export default async function Publish({
  id,
  status,
}: {
  id: string;
  status?: string;
}) {
  const db = await client();

  const { data } = await db
    .from("businesses")
    .select("public_slug")
    .eq("id", id)
    .single();

  if (!data) {
    return <p>Couldn’t load listing settings.</p>;
  }

  const slug = data.public_slug;

  return (
    <section
      className="
        dl-business-publish mb-5 rounded-2xl
        border border-stone-400/30
        bg-[#F8FAFC] p-5
      "
    >
      <div className="d70Listing">
        <strong>Public profile</strong>
        <span data-live={Boolean(slug)}>{slug ? "Published" : "Private"}</span>
      </div>

      <p className="my-3 text-sm">
        When published, anyone can see your business name, category, description, cover, branch names and
        active service names, prices and durations. Manage appointment access in
        Business appointments.
      </p>

      <form
        action={change.bind(null, id)}
        className="flex flex-wrap items-center gap-3"
      >
        {slug ? (
          <>
            <a
              className="underline wrap-anywhere"
              href={"/discover?shop=" + slug}
            >
              View public page
            </a>

            <CopyListing slug={slug} />
            <button className="btn outline" name="hide" value="yes">
              Unpublish
            </button>
          </>
        ) : (
          <>
            <label>
              Link name (lowercase letters, numbers and hyphens)
              <input
                name="slug"
                required
                minLength={3}
                maxLength={60}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                placeholder="your-business"
                className="
                  block w-full rounded-xl
                  border border-stone-400
                  p-3
                "
              />
            </label>

            <button className="btn accent">Publish profile</button>
          </>
        )}
      </form>

      <div role="status">
        {status === "taken" && "That link name is taken. Try another."}

        {status === "failed" && "Couldn’t update the listing."}

        {status === "saved" && "Listing updated."}
      </div>
    </section>
  );
}
