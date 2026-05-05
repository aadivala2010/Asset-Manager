import { notFound } from "next/navigation";
import { TrackerView } from "@/components/market-tracker";

const SECTIONS = new Set(["watchlist", "portfolio", "settings"]);

export default async function SectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;

  if (!SECTIONS.has(section)) {
    notFound();
  }

  return <TrackerView section={section as "watchlist" | "portfolio" | "settings"} />;
}
