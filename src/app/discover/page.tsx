import AppNavigation from "@/components/AppNavigation";
import BranchMenu from "@/components/BranchMenu";
import { ThemeButton } from "@/components/Theme";
import Image from "next/image";
import { client } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Listing = {
  id: string;
  public_slug: string;
  name: string;
  category: string | null;
  description: string | null;
  locations: string[];
  offerings: string[];
};

export default async function Discover({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    shop?: string;
    branch?: string;
    service?: string;
  }>;
}) {
  const params = await searchParams;

  const q = typeof params.q === "string" ? params.q.trim().toLowerCase() : "";

  const slug = typeof params.shop === "string" ? params.shop : "";

  const db = await client();

  const user = (await db.auth.getUser()).data.user;

  const owned = user
    ? (
        await db
          .from("businesses")
          .select("id")
          .eq("owner_id", user.id)
          .limit(1)
      ).data
    : null;

  const query = db.from("directory").select("*").order("name");

  const { data, error } = await (slug ? query.eq("public_slug", slug) : query);

  const shops = ((data ?? []) as Listing[]).filter(
    (shop) =>
      slug ||
      [shop.name, shop.category, ...shop.locations, ...shop.offerings]
        .join(" ")
        .toLowerCase()
        .includes(q),
  );

  return (
    <div id="home" className="discover dl-explore-page">
      <main className="mx-auto max-w-6xl px-5 py-7">
        {/* NAVIGATION */}

        <header
          className="
            flex flex-wrap items-center
            justify-between gap-2 py-3
          "
        >
          <a href="/" className="logo">
            Dayloop
            <span className="text-[#B9165D]">.</span>
          </a>

          <div
            className="
              flex flex-wrap items-center
              gap-3 text-sm
            "
          >
            <ThemeButton />

            {user && <a href="/bookings">My bookings</a>}

            <a href={user ? "/account" : "/sign-in"}>
              {user ? "My account" : "Sign in"}
            </a>

            {user && (owned == null || owned.length > 0) && (
              <a
                href="/dashboard"
                className="
                    rounded-full
                    bg-[#B9165D]
                    px-4 py-3
                    font-bold text-white
                  "
              >
                Business mode
              </a>
            )}
          </div>
        </header>
        {user && <a href="/account" className="dl-return-link">Back to account</a>}

        {/* SEARCH AND DISCOVERY */}

        {slug ? (
          <a className="my-7 inline-block underline" href="/discover">
            ← All businesses
          </a>
        ) : (
          <>
            <h1
              style={{
                fontSize: "clamp(36px,5vw,68px)",
              }}
            >
              Find a <em>service.</em>
            </h1>

            <form className="mb-7 flex flex-wrap gap-3" action="/discover">
              <input
                type="search"
                name="q"
                defaultValue={q}
                aria-label="Search businesses"
                className="
                  min-w-0 flex-1 rounded-full
                  border border-stone-400
                  bg-white px-5 py-3
                "
                placeholder="Name, service or area"
              />

              <button className="btn accent">Search</button>
            </form>
          </>
        )}

        {/* ERROR AND EMPTY STATES */}

        {error ? (
          <p role="alert">Couldn’t load businesses. Please refresh.</p>
        ) : (
          !shops.length && (
            <p>
              {slug
                ? "This profile is unavailable."
                : q
                  ? "No matches. Try a different area or service."
                  : "No businesses have published yet."}
            </p>
          )
        )}

        {/* BUSINESS DIRECTORY */}

        <div className={slug ? "" : "grid gap-5 md:grid-cols-2"}>
          {shops.map(async (shop) => {
            const { data: cover } = await db.storage
              .from("shop-images")
              .createSignedUrl(shop.id + "/cover.webp", 300);

            return (
              <article
                key={shop.id}
                className="
                  min-w-0 overflow-hidden
                  rounded-3xl border
                  border-black/10
                  bg-[#F8FAFC]
                  wrap-anywhere
                "
              >
                {/* BUSINESS COVER */}

                {cover?.signedUrl && (
                  <div className="relative aspect-[3/1]">
                    <Image
                      unoptimized
                      fill
                      src={cover.signedUrl}
                      alt=""
                      className="object-cover"
                    />
                  </div>
                )}

                {/* BUSINESS INFORMATION */}

                <div className="grid gap-3 p-6">
                  <small>{shop.category || "Local business"}</small>

                  <strong className="text-3xl tracking-tight">
                    {shop.name}
                  </strong>

                  {!slug && <p>{shop.locations.join(" · ")}</p>}

                  {slug && <p>{shop.description}</p>}

                  {!slug && <div>{shop.offerings.join(" · ")}</div>}

                  {/* BRANCH AND SERVICE SELECTION */}

                  {slug ? (
                    <BranchMenu
                      slug={shop.public_slug}
                      branch={params.branch}
                      service={params.service}
                    />
                  ) : (
                    <a
                      className="btn accent"
                      href={"/discover?shop=" + shop.public_slug}
                    >
                      View profile →
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </main>
      {user && <AppNavigation />}
    </div>
  );
}
