import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "StuNs | 学習SNS",
    short_name: "StuNs",
    description: "高校生・学生向け学習SNS「StuNs」。科目ごとに質問・回答できます。",
    start_url: "/",
    display: "standalone",
    background_color: "#f0f5fa",
    theme_color: "#2563eb",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
