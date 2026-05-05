"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LandingView } from "@/components/market-tracker";

const LAST_SECTION_KEY = "tracker.lastSection.v1";
const SECTIONS = new Set(["watchlist", "portfolio", "settings"]);

export default function Page() {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const lastSection = window.localStorage.getItem(LAST_SECTION_KEY);
      if (lastSection && SECTIONS.has(lastSection)) {
        router.replace(`/${lastSection}`);
        return;
      }
    } finally {
      setReady(true);
    }
  }, [router]);

  if (!ready) return null;
  return <LandingView />;
}
