import { ProfileDescription, SettingsSave } from "./SettingsFields";
import "./owner-operations.css";
import Image from "next/image";
import { redirect } from "next/navigation";
import { client } from "@/lib/auth";
import ShopPhoto from "./ShopPhoto";

async function upload(id: string, kind: string, body: FormData) {
  "use server";

  const db = await client(true);

  const file = body.get("photo");

  if (
    !(file instanceof File) ||
    file.type !== "image/webp" ||
    file.size > 800000
  ) {
    return false;
  }

  const { error } = await db.storage
    .from("shop-images")
    .upload(id + "/" + kind + ".webp", file, {
      upsert: true,
      cacheControl: "0",
    });

  return !error;
}

async function save(id: string, form: FormData) {
  "use server";

  const db = await client(true);

  const user = (await db.auth.getUser()).data.user;

  if (!user) {
    redirect("/sign-in");
  }

  const read = (key: string) => String(form.get(key) ?? "").trim();

  const { error } = await db
    .from("businesses")
    .update({
      name: read("name"),
      category: read("category"),
      phone: read("phone"),
      description: read("description"),
    })
    .eq("id", id)
    .eq("owner_id", user.id)
    .select("id")
    .single();

  redirect(
    "/dashboard?shop=" + id + "&profile=" + (error ? "failed" : "saved"),
  );
}

type Shop = {
  id: string;
  name: string;
  category: string | null;
  phone: string | null;
  description: string | null;
  branches: {
    services: {
      active: boolean;
    }[];
  }[];
};

export default async function Profile({
  shop,
  status,
}: {
  shop: Shop;
  status?: string;
}) {
  const db = await client();

  const photo = async (kind: string) =>
    (
      await db.storage
        .from("shop-images")
        .createSignedUrl(shop.id + "/" + kind + ".webp", 3600)
    ).data?.signedUrl;

  const [cover, logo] = await Promise.all([photo("cover"), photo("logo")]);

  const items = shop.branches.flatMap((b) => b.services);

  const field = "block w-full mt-1 rounded-xl border border-stone-400 p-3";

  return (
    <section className="dl-business-profile mb-6 overflow-hidden rounded-3xl">
      <div className="d70Cover relative h-48 sm:h-56 lg:h-64 bg-[#0F1B3D]" data-photo={Boolean(cover)}>
        {cover && (
          <Image unoptimized fill src={cover} alt="" className="object-cover" />
        )}

        <span className="d70CoverLabel absolute left-5 top-5 rounded-full bg-black/80 text-white px-4 py-2 text-xs">
          Business profile
        </span>

        <div className="absolute left-6 -bottom-8 size-20 rounded-2xl border-4 border-[#F8FAFC] bg-[#0F1B3D] text-white grid place-items-center text-3xl overflow-hidden">
          {logo ? (
            <Image
              unoptimized
              fill
              src={logo}
              alt=""
              className="object-cover"
            />
          ) : (
            shop.name[0]
          )}
        </div>
      </div>

      <div className="p-6 pt-12 wrap-anywhere">
        {shop.category && <p className="dlCategory">{shop.category}</p>}

        <h1
          style={{
            fontSize: "clamp(26px,3vw,38px)",
            margin: "10px 0",
          }}
        >
          {shop.name}
        </h1>

        {shop.description && <p className="w29About">{shop.description}</p>}
        {shop.phone && <p className="w29Phone">{shop.phone}</p>}
        {(!shop.phone || !shop.category || !shop.description) && (
          <p className="w29Hint">Optional details missing · {[
            !shop.category && "Category", !shop.phone && "Phone", !shop.description && "Description",
          ].filter(Boolean).join(" · ")}</p>
        )}

        <div className="w29Links">
          <a
            href={"/dashboard?shop=" + shop.id + "&view=branches"}
            className="btn outline"
          >
            <span>Branches</span><strong>{shop.branches.length}</strong>
          </a>

          <a
            href={"/dashboard?shop=" + shop.id + "&view=services"}
            className="btn solid"
          >
            <span>Active services</span><strong>{items.filter((s) => s.active).length}</strong>
          </a>
        </div>

        <div role="status">
          {status === "saved"
            ? "Profile saved."
            : status === "failed"
              ? "Couldn’t save. Check the business name."
              : ""}
        </div>

        <details className="w29Fold" open={status === "failed"}>
          <summary>Edit business profile</summary>

          <form action={save.bind(null, shop.id)} className="dlShopFields grid gap-4 my-5">
            <label>
              Business name
              <input
                className={field}
                name="name"
                defaultValue={shop.name}
                required
                minLength={2}
                maxLength={80}
              />
            </label>

            <label>
              Category
              <input
                className={field}
                name="category"
                defaultValue={shop.category ?? ""}
                maxLength={60}
              />
            </label>

            <label>
              Business phone
              <input
                className={field}
                name="phone"
                type="tel"
                defaultValue={shop.phone ?? ""}
                maxLength={24}
              />
            </label>

            <label>
              Business description
              <ProfileDescription initial={shop.description ?? ""} />
            </label>

            <SettingsSave label="Save profile" />
          </form>

        </details>
        <details className="w29Fold">
          <summary>Logo and cover photo</summary>
          <p className="w29Hint">Choose a square logo and a wide cover. Preview each photo before saving.</p>

          <div className="dlShopPictures grid gap-4 mt-3 lg:grid-cols-2">
            <ShopPhoto
              label="Logo"
              upload={upload.bind(null, shop.id, "logo")}
            />

            <ShopPhoto
              label="Cover photo"
              upload={upload.bind(null, shop.id, "cover")}
            />
          </div>
        </details>
      </div>
    </section>
  );
}
