import {
  MapPin,
  UserRound,
  BriefcaseBusiness,
  Store,
} from "lucide-react";

export function BookingBusiness({ startsAt, summary }: {
  startsAt: string;
  summary: string | null | undefined;
}) {
  const stamp = Date.parse(startsAt);
  const details = <CustomerRecordDetails summary={summary} />;
  if (!Number.isFinite(stamp)) return details;
  const at = new Date(stamp);
  const month = at.toLocaleDateString("en-GB", { month: "short", timeZone: "Africa/Accra" });
  return (
    <div className="v60Business">
      <time className="v60Calendar" dateTime={startsAt} aria-hidden="true">
        <span>{month}</span>
        <b>{at.getUTCDate()}</b>
      </time>
      {details}
    </div>
  );
}

type Props = {
  summary: string | null | undefined;
};

export default function CustomerRecordDetails({
  summary,
}: Props) {
  const original = summary?.trim() ?? "";

  const parts = original
    .split("·")
    .map((part) => part.trim());

  const structured =
    parts.length === 4 &&
    parts.every(Boolean);

  if (!structured) {
    return (
      <div className="dl-record-details">
        <div className="dl-record-detail">
          <Store aria-hidden="true" />
          <span>
            {original || "Service details unavailable"}
          </span>
        </div>
      </div>
    );
  }

  const [business, branch, service, worker] = parts;

  return (
    <div className="dl-record-details">
      <div className="dl-record-business">
        {business}
      </div>

      <div className="dl-record-detail dl-record-service">
        <BriefcaseBusiness aria-hidden="true" />
        <span>{service}</span>
      </div>

      <div className="dl-record-detail">
        <MapPin aria-hidden="true" />
        <span>{branch}</span>
      </div>

      <div className="dl-record-detail">
        <UserRound aria-hidden="true" />
        <span>{worker}</span>
      </div>
    </div>
  );
}
