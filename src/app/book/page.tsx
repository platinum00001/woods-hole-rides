import type { Metadata } from "next";
import { BookingForm } from "@/components/BookingForm";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "Book a Ride",
  description: `Request a ride with ${siteConfig.businessName}. Saturday times fill fast — send the full trip and we'll confirm if the car is free.`,
};

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const { code } = await searchParams;
  return (
    <section className="page">
      <div className="page-intro">
        <p className="eyebrow">Book a ride</p>
        <h1>Tell us where, when, and who is riding.</h1>
        <p className="lede">
          The more complete the request, the faster we can say yes — or call you with the closest time that works.
          Times are Eastern.
        </p>
      </div>
      <BookingForm initialCode={code} />
    </section>
  );
}
