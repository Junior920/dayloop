import { formatPhone } from "@/lib/formatPhone";
import { VisitPass, VisitSchedule } from "./VisitPass";
import CustomerRecordDetails, { BookingBusiness } from "./CustomerRecordDetails";
import RemoveTicket from "./RemoveTicket";
import "./customer-records.css";

type Props = {
  id: string;
  kind: "appointment" | "queue";
  status: string;
  statusLabel?: string;
  summary: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  startsAt?: string;
  date: string;
  time?: string;
  minutes?: number;
  ticket: string;
  price: string;
  action: (form: FormData) => Promise<void>;
};

export default function CustomerRecordCard({
  id,
  kind,
  status,
  statusLabel,
  summary,
  customerName,
  customerPhone,
  startsAt,
  date,
  time,
  minutes,
  ticket,
  price,
  action,
}: Props) {
  return (
    <article
      id={"visit-" + id}
      className="dl-history-card dl-unified-record vpHistory"
    >
      <div className="dl-unified-top">
        <span
          className="dl-history-status"
          data-status={status}
        >
          {statusLabel ?? status.replace(/_/g, " ")}
        </span>

      </div>
      <VisitPass code={ticket} name={customerName} appointment={kind === "appointment"} />
      <VisitSchedule date={date} time={time} minutes={minutes} />
      {kind === "appointment" && startsAt
        ? <BookingBusiness startsAt={startsAt} summary={summary} />
        : <CustomerRecordDetails summary={summary} />}
      {customerPhone && (
        <div className="vpLine">
          <span>Contact</span>
          <a href={"tel:" + customerPhone}>{formatPhone(customerPhone)}</a>
        </div>
      )}
      <div className="vpLine vpPrice"><span>Service price</span><strong>{price}</strong></div>
      <div className="dl-unified-remove">
        <RemoveTicket id={id} action={action} kind={kind} ticket={ticket} date={date} />
      </div>
    </article>
  );
}
