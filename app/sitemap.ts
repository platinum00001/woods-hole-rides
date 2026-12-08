import type { MetadataRoute } from "next";
import { SITE } from "@/lib/config";
export default function sitemap(): MetadataRoute.Sitemap {
  const d = new Date("2026-12-08");
  return ["", "/accessibility", "/partners", "/login", "/privacy", "/terms"].map((p) => ({ url: `${SITE.url}${p}`, lastModified: d, changeFrequency: "monthly", priority: p === "" ? 1 : 0.6 }));
}
