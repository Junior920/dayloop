import { client } from "@/lib/auth";
import OwnerSummary from "./OwnerSummary";

async function load(shop: string, branch: string, days: number) {
  "use server";

  const db = await client();

  const { data, error } = await db.rpc("owner_summary_trends", {
    p_shop: shop,
    p_branch: branch || null,
    p_days: days,
  });

  return error ? null : data;
}

export default async function VisitSummary({
  shop,
  branches,
}: {
  shop: string;
  branches: {
    id: string;
    name: string;
  }[];
}) {
  const initial = await load(shop, "", 7);

  if (!initial) {
    return (
      <p role="status">
        Visit summary unavailable. Check your connection and subscription.
        Advanced reports require Professional or Enterprise access.
      </p>
    );
  }

  return (
    <OwnerSummary
      key={shop}
      branches={branches.map(({ id, name }) => ({
        id,
        name,
      }))}
      initial={initial}
      loadAction={load.bind(null, shop)}
    />
  );
}
