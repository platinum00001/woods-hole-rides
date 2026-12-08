import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "Woods Hole Valet & Transport Co.", short_name: "WH Valet", start_url: "/", display: "standalone", background_color: "#fbf8f1", theme_color: "#1b1e23", icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }] };
}
