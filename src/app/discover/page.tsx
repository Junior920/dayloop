import { Suspense } from "react";

import {
  ArrowRight,
  MapPin,
  Search,
} from "lucide-react";

import Cover from "./Cover";
import "./explore.css";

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
    category?: string;
    shop?: string;
    branch?: string;
    service?: string;
  }>;
}) {
  const params = await searchParams;

  const q =
    typeof params.q === "string"
      ? params.q.trim().slice(0, 100)
      : "";

  const category =
    typeof params.category === "string"
      ? params.category.trim()
      : "";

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

  const all = (data ?? []) as Listing[];

  const label = (shop: Listing) =>
    shop.category?.trim() || "Local business";

  const categories = Array.from(
    new Set(all.map(label))
  ).sort();

  const normalize = (value: string) =>
    value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ").trim();

  const words = normalize(q)
    .split(/\s+/)
    .filter(Boolean);

  const shops = all.filter((shop) => {
    if (slug) return true;

    const text = normalize([
      shop.name,
      label(shop),
      ...shop.locations,
      ...shop.offerings,
    ].join(" "));

    return (
      (!category || category === label(shop)) &&
      words.every((word) => text.includes(word))
    );
  });

  const filter = new URLSearchParams();

  if (q) filter.set("q", q);

  if (category) filter.set("category", category);

  const back =
    "/discover" + (filter.size ? "?" + filter : "");

  // LOAD BUSINESS COVERS IN THE BACKGROUND

  async function getCovers() {
    const urls = new Map<string, string>();

    if (error || !shops.length) return urls;

    try {
      const paths = shops.map(
        (shop) => shop.id + "/cover.webp"
      );

      const result = await db.storage
        .from("shop-images")
        .createSignedUrls(paths, 300);

      for (const c of result.data ?? []) {
        if (c.path && c.signedUrl && !c.error) {
          urls.set(c.path, c.signedUrl);
        }
      }
    } catch {
      return urls;
    }

    return urls;
  }

  const covers = getCovers();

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

        <div className="dx">
          {slug ? (
            <Link className="dxBack" href={back}>
              &larr; {filter.size ? "Back to results" : "All businesses"}
            </Link>
          ) : (
            <>
              <h1>Find a service</h1>

              <form
                action="/discover"
                className="dxSearch"
                key={back}
              >
                <label>
                  <Search size={19} aria-hidden />

                  <input
                    type="search"
                    name="q"
                    defaultValue={q}
                    maxLength={100}
                    placeholder="Business, service or area"
                    aria-label="Search businesses"
                  />
                </label>

                <select
                  name="category"
                  defaultValue={category}
                  aria-label="Category"
                >
                  <option value="">All categories</option>

                  {category && !categories.includes(category) && (
                    <option value={category}>
                      {category}
                    </option>
                  )}

                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                <button type="submit">
                  Search
                </button>
              </form>

              {!error && (
                <div className="dxResults" role="status">
                  <strong>
                    {shops.length}{" "}
                    {shops.length === 1
                      ? "business"
                      : "businesses"}
                  </strong>

                  {(q || category) && (
                    <Link href="/discover">
                      Clear filters
                    </Link>
                  )}
                </div>
              )}
            </>
          )}

          {/* EMPTY AND ERROR STATES */}

          {error ? (
            <p role="alert">
              Could not load businesses. Please refresh.
            </p>
          ) : !shops.length ? (
            <p className="dxEmpty">
              {slug
                ? "This profile is unavailable."
                : q || category
                  ? "No matches. Try another service or area, or clear your filters."
                  : "No businesses have published yet."}
            </p>
          ) : null}

          {/* BUSINESS CARDS */}

          <div className={slug ? "dxProfile" : "dxGrid"}>
            {shops.map((shop, index) => {
              const cat = label(shop);

              const photo =
                /barber/i.test(cat)
                  ? "barber"
                  : /hair|beauty|salon|nail/i.test(cat)
                    ? "beauty"
                    : /spa|wellness|massage/i.test(cat)
                      ? "wellness"
                      : "local";

              const href =
                "/discover?" +
                new URLSearchParams({
                  ...Object.fromEntries(filter),
                  shop: shop.public_slug,
                });

              return (
                <article key={shop.id} className="dxCard">

                  <div
                    className="dxPhoto"
                    style={{
                      backgroundImage:
                        "url(/images/brand/category-" +
                        photo +
                        ".webp)",
                    }}
                  >
                    <Suspense fallback={null}>
                      <SignedPhoto
                        covers={covers}
                        path={shop.id + "/cover.webp"}
                        first={index === 0}
                      />
                    </Suspense>

                    <span>{cat}</span>
                  </div>

                  <div className="dxBody">
                    {slug ? (
                      <h1>{shop.name}</h1>
                    ) : (
                      <h2>{shop.name}</h2>
                    )}

                    {!!shop.locations.length && (
                      <div className="dxPlace">
                        <MapPin size={17} aria-hidden />

                        {shop.locations.join(" / ")}
                      </div>
                    )}

                    {slug ? (
                      <>
                        {shop.description && (
                          <p>{shop.description}</p>
                        )}

                        <BranchMenu
                          filters={filter.toString()}
                          slug={shop.public_slug}
                          branch={params.branch}
                          service={params.service}
                        />
                      </>
                    ) : (
                      <>
                        <div className="dxTags">
                          {shop.offerings.slice(0, 3).map(
                            (item) => (
                              <span key={item}>
                                {item}
                              </span>
                            )
                          )}

                          {shop.offerings.length > 3 && (
                            <span>
                              +{shop.offerings.length - 3}
                            </span>
                          )}
                        </div>

                        <Link
                          className="dxOpen"
                          href={href}
                          prefetch={false}
                          aria-label={
                            "View profile for " + shop.name
                          }
                        >
                          View profile

                          <ArrowRight size={18} aria-hidden />
                        </Link>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </main>
      {user && <AppNavigation />}
    </div>
  );
}


async function SignedPhoto({
  covers,
  path,
  first,
}: {
  covers: Promise<Map<string, string>>;
  path: string;
  first: boolean;
}) {
  const url = (await covers).get(path);

  return url ? (
    <Cover key={url} url={url} first={first} />
  ) : null;
}
