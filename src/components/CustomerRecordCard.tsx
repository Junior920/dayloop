import { formatPhone } from "@/lib/formatPhone";
import { Clock3, UserRound, Phone } from "lucide-react";
import CustomerRecordDetails from "./CustomerRecordDetails";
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
  date: string;
  time?: string;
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
  date,
  time,
  ticket,
  price,
  action,
}: Props) {
  return (
    <article
      id={"visit-" + id}
      className="dl-history-card dl-unified-record"
    >
      <div className="dl-unified-top">
        <span
          className="dl-history-status"
          data-status={status}
        >
          {statusLabel ?? status.replace(/_/g, " ")}
        </span>

        <span className="dl-unified-date">
          {date}
        </span>
      </div>

      <CustomerRecordDetails summary={summary} />

      {time && (
        <div className="dl-record-detail">
          <Clock3 aria-hidden="true" />
          <span>{time.toUpperCase()} GMT</span>
        </div>
      )}

      {(customerName || customerPhone) && (
        <div className="dl-unified-customer">
          <span className="dl-unified-label">
            Customer details
          </span>

          {customerName && (
            <div className="dl-record-detail">
              <UserRound aria-hidden="true" />
              <span>{customerName}</span>
            </div>
          )}

          {customerPhone && (
            <div className="dl-record-detail">
              <Phone aria-hidden="true" />
              <a href={"tel:" + customerPhone}>
                {formatPhone(customerPhone)}
              </a>
            </div>
          )}
        </div>
      )}

      <div className="dl-unified-payment">
        <div className="dl-unified-ticket">
          <span className="dl-unified-label">
            {kind === "appointment"
              ? "Appointment ticket"
              : "Queue ticket"}
          </span>

          <span className="dl-history-number">
            {ticket}
          </span>
        </div>

        <div className="dl-unified-amount">
          <span className="dl-unified-label">
            Service price
          </span>

          <strong>{price}</strong>
        </div>
      </div>

      <div className="dl-unified-remove">
        <RemoveTicket id={id} action={action} kind={kind} ticket={ticket} date={date} />
      </div>
    </article>
  );
}
