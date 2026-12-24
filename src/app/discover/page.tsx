import Link from "next/link";
import AppNavigation from "@/components/AppNavigation";
import CustomerHeader from "@/components/CustomerHeader";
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

  const query = db
    .from("directory")
    .select(
      "id,public_slug,name,category,description,locations,offerings"
    )
    .order("name");

  const [authResult, directoryResult] = await Promise.all([
    db.auth.getUser(),
    slug ? query.eq("public_slug", slug) : query,
  ]);

  const user = authResult.data.user;
  const { data, error } = directoryResult;

  const shops = ((data ?? []) as Listing[]).filter(
    (shop) =>
      slug ||
      [shop.name, shop.category, ...shop.locations, ...shop.offerings]
        .join(" ")
        .toLowerCase()
        .includes(q),
  );

  const covers = new Map<string, string>();

  if (!error && shops.length) {
    const paths = shops.map(
      (shop) => shop.id + "/cover.webp"
    );

    const { data: signedCovers } = await db.storage
      .from("shop-images")
      .createSignedUrls(paths, 300);

    for (const cover of signedCovers ?? []) {
      if (cover.path && cover.signedUrl && !cover.error) {
        covers.set(cover.path, cover.signedUrl);
      }
    }
  }

  return (
    <div id="home" className="discover dl-explore-page">
      {user && (
        <CustomerHeader
          name={[
            user.user_metadata.display_name,
            user.user_metadata.full_name,
            user.user_metadata.name,
          ].find(
            (value): value is string =>
              typeof value === "string" && value.trim().length > 0
          )}
          email={user.email}
        />
      )}
      <main className="mx-auto max-w-6xl px-5 py-7">
        {/* NAVIGATION */}

        {!user && (
          <header className="flex items-center justify-between gap-3 py-3">
            <Link href="/" className="dl-customer-header-brand">
              <Image src="/icon.svg" alt="" width={34} height={34} />
              <span>Dayloop</span>
            </Link>

            <div className="flex items-center gap-3">
              <ThemeButton />
              <Link href="/sign-in" className="btn accent">
                Sign in
              </Link>
            </div>
          </header>
        )}

        {/* SEARCH AND DISCOVERY */}

        {slug ? (
          <Link className="my-7 inline-block underline" href="/discover">
            ← All businesses
          </Link>
        ) : (
          <>
            <h1
              style={{
                fontSize: "clamp(36px,5vw,68px)",
              }}
            >
              Find a service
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
          {shops.map((shop) => {
            const coverUrl = covers.get(shop.id + "/cover.webp");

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

                {coverUrl && (
                  <div className="relative aspect-[3/1]">
                    <Image
                      unoptimized
                      fill
                      src={coverUrl}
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
                    <Link
                      className="btn accent"
                      href={"/discover?shop=" + shop.public_slug}
                    >
                      View profile →
                    </Link>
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
