import Link from "next/link";
import PageHero from "@/components/PageHero";
export default function NotFound() {
  return (<><PageHero eyebrow="Page not found" title="This page missed the boat." lead="The page you're looking for isn't here." />
    <section className="bg-paper"><div className="wrap text-center"><Link className="btn btn-navy" href="/">Back to home</Link></div></section></>);
}
