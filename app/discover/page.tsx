import type { Metadata } from "next";
import { Discover } from "@/components/Discover";

export const metadata: Metadata = { title: "Discover | Countdowns" };

export default function DiscoverPage() {
  return <Discover />;
}
