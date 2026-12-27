"use client";

import Link from "next/link";
import "./setup-guide.css";
import {
  Store,
  Users,
  Link2,
  LayoutDashboard,
  ArrowRight,
  ArrowUpRight,
} from "lucide-react";

const steps = [
  {
    icon: Store,
    title: "Add your business",
    description:
      "Enter your business name and branch location. Add a logo and cover photo.",
  },
  {
    icon: Users,
    title: "Set prices and hours",
    description:
      "List each service, its price and duration. Assign a team member and set their hours.",
  },
  {
    icon: Link2,
    title: "Publish and share",
    description:
      "Publish your profile and share your booking link with customers.",
  },
  {
    icon: LayoutDashboard,
    title: "Manage your day",
    description:
      "Check in arrivals, call the next ticket and mark services complete.",
  },
];

export default function BusinessOnboarding() {

  return (
    <section
      id="get-started"
      className="dl-v3-onboarding"
      aria-labelledby="onboarding-heading"
    >
      <div className="wrap dl-v3-onboarding-layout">
        <div className="dl-v3-onboarding-intro">
          <h2 id="onboarding-heading">
            Start taking bookings<br />
            <em>with Dayloop</em>
          </h2>

          <p>
            Set up your first branch, then share one link so customers can book or join your queue.
          </p>

          <div className="dl-v3-onboarding-actions">
            <Link
              href="/sign-in?setup=business"
              className="btn accent"
            >
              Set up your business
              <ArrowRight aria-hidden="true" />
            </Link>

            <a
              href="https://wa.me/233549984292?text=Hello%20Dayloop%2C%20I%20need%20help%20setting%20up%20my%20business."
              target="_blank"
              rel="noopener noreferrer"
              className="dl-v3-onboarding-help"
            >
              Need help getting started?
              <ArrowUpRight aria-hidden="true" />
            </a>
          </div>
        </div>

        <ol className="dl-v3-onboarding-steps">
          {steps.map((step, index) => {
            const Icon = step.icon;

            return (
              <li key={step.title}>
                <div className="dl-v3-step-number">
                  {String(index + 1).padStart(2, "0")}
                </div>

                <div className="dl-v3-step-icon">
                  <Icon aria-hidden="true" />
                </div>

                <div className="dl-v3-step-content">
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
