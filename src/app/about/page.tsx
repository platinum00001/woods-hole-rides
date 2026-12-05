import type { Metadata } from "next";
import Link from "next/link";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "About",
  description: `${siteConfig.businessName} is a one-vehicle local ride service for Falmouth and Woods Hole, Massachusetts.`,
};

export default function AboutPage() {
  return (
    <section className="page narrow">
      <p className="eyebrow">About</p>
      <h1>A local car, with an honest schedule.</h1>
      <div className="prose">
        <p>
          {siteConfig.businessName} serves Falmouth and Woods Hole, Massachusetts — village streets, the Steamship
          Authority ferry terminal, and the longer hops people actually need: Cape airports, and Boston or Logan by
          request.
        </p>
        <p>
          {siteConfig.scheduling.vehicles.filter((vehicle) => vehicle.active).length === 1
            ? "There is one vehicle."
            : `There are ${siteConfig.scheduling.vehicles.filter((vehicle) => vehicle.active).length} vehicles.`}{" "}
          The booking page checks whether a free car can reach you on time and still make its next pickup, with a{" "}
          {siteConfig.scheduling.bufferMinutes}-minute buffer between rides. If it can, the ride is confirmed. If the
          time is already taken, we save your request and contact you. We would rather say so than leave you waiting
          at the terminal.
        </p>
        <p>
          The car starts the day at {siteConfig.scheduling.baseLabel}. Between rides it comes from the previous
          drop-off. That drive is part of the schedule, along with the trip itself and the drive onward.
        </p>
        <p>
          Adding another vehicle later is a one-line change in the schedule settings. Until then, a time is open only
          when this car is free.
        </p>
        <p>
          <Link className="btn btn-primary" href="/book">
            Book a Ride
          </Link>
        </p>
      </div>
    </section>
  );
}
