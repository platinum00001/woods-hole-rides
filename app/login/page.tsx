import type { Metadata } from "next";
import { Suspense } from "react";
import PageHero from "@/components/PageHero";
import LoginForm from "./LoginForm";
export const metadata: Metadata = { title: "Sign in", description: "Sign in or create a free account to book ferry valet and rides.", alternates: { canonical: "/login" } };
export default function Login() {
  return (
    <>
      <PageHero eyebrow="Your account" title="Sign in to book" lead="Create a free account to schedule ferry valet, airport, bus and local rides — and track every booking." />
      <section className="bg-cream"><div className="wrap max-w-xl"><Suspense><LoginForm /></Suspense></div></section>
    </>
  );
}
