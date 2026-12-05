import type { Metadata } from "next";
import { AdminApp } from "@/components/AdminApp";

export const metadata: Metadata = {
  title: "Schedule",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <section className="page">
      <AdminApp />
    </section>
  );
}
