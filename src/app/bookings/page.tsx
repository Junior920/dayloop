import BookingContent from "@/components/BookingContent";
import { redirect } from "next/navigation";

export default async function Bookings({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const params = await searchParams;

  if (params.owner === "1") {
    redirect("/dashboard?view=bookings");
  }

  return (
    <BookingContent
      searchParams={Promise.resolve(params)}
    />
  );
}