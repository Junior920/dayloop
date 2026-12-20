import { client } from "@/lib/auth";
import OwnerSummary from "./OwnerSummary";

// LOAD BUSINESS ANALYTICS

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

// BUSINESS REPORT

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
  return (
    <OwnerSummary
      key={shop}
      branches={branches.map(({ id, name }) => ({
        id,
        name,
      }))}
      initial={await load(shop, "", 7)}
      loadAction={load.bind(null, shop)}
    />
  );
}
