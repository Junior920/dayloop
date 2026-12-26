import { Suspense } from "react";
import AppNavigation from "./AppNavigation";
import "./customer-loading.css";

type Props = {
  title: string;
  variant?: "explore" | "records" | "account";
};

export default function CustomerLoading({
  title,
  variant = "records",
}: Props) {
  return (
    <div className={variant === "explore" ? "dl-loading-page" : "dl-loading-page dlWithNav"}>
      {variant !== "explore" && (
        <Suspense fallback={null}>
          <AppNavigation loading />
        </Suspense>
      )}
      <main className="dl-loading-content" aria-busy="true">
        <h1>{title}</h1>

        <span className="dl-loading-sr" role="status">
          Loading {title.toLowerCase()}.
        </span>

        <div aria-hidden="true">
          <div className="dl-sk dl-sk-description" />

          {variant === "explore" && (
            <div className="dl-sk dl-sk-search" />
          )}

          {variant === "records" && (
            <div className="dl-sk-tabs">
              <div className="dl-sk" />
              <div className="dl-sk" />
            </div>
          )}

          <div className={`dl-sk-grid dl-sk-${variant}`}>
            {[0, 1, 2, 3].map((item) => (
              <div className="dl-sk-card" key={item}>
                {variant === "explore" && (
                  <div className="dl-sk dl-sk-cover" />
                )}

                <div className="dl-sk-body">
                  <div className="dl-sk dl-sk-short" />
                  <div className="dl-sk dl-sk-heading" />
                  <div className="dl-sk dl-sk-line" />
                  <div className="dl-sk dl-sk-medium" />

                  <div className="dl-sk-footer">
                    <div className="dl-sk dl-sk-number" />
                    <div className="dl-sk dl-sk-price" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
