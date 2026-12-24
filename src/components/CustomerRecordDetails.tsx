import {
  MapPin,
  UserRound,
  BriefcaseBusiness,
  Store,
} from "lucide-react";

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