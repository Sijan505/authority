// A small line icon for each Request Desk category (config/site.ts conciergeCategories).

const PATHS: Record<string, string> = {
  Dining: "M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M16 21V3c-2 1.5-3 4-3 7h3",
  Stays: "M3 19V8M3 14h18v5M21 19v-5a3 3 0 0 0-3-3h-7v3M7 11.5a1.5 1.5 0 1 0 0-.01",
  Experiences: "M12 3l2.4 5.6L20 9.3l-4.3 3.9 1.2 5.8L12 16.1 7.1 19l1.2-5.8L4 9.3l5.6-.7z",
  "Fashion and finds": "M9 4l3 2 3-2 5 3-2 4-2-1v10H8V10l-2 1-2-4z",
  "Travel and itineraries": "M3 12l18-8-6 17-3-7zM12 14l3-3",
  Introductions: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6M2.5 20a5.5 5.5 0 0 1 11 0M15 14.5a5.5 5.5 0 0 1 6.5 5.5",
  "Something else": "M12 4v16M4 12h16",
};

export function CategoryIcon({ category, className = "h-5 w-5" }: { category: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[category] ?? PATHS["Something else"]} />
    </svg>
  );
}
