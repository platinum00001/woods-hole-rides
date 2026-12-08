import type { Metadata } from "next";
import Dashboard from "./Dashboard";
export const metadata: Metadata = { title: "My bookings", robots: { index: false } };
export default function Page() { return <Dashboard />; }
