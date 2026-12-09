/**
 * Shown the moment a tab is tapped, while its content comes from the server. Because the
 * app has this boundary, Next.js also prefetches every tab up to here, so switching is instant.
 */
export default function AppLoading() {
  return (
    <main aria-busy="true" aria-label="Loading">
      <div className="app-header border-b border-line px-5 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-7">
        <div className="mx-auto max-w-xl">
          <div className="sk h-6 w-36" />
          <div className="sk mt-3 h-2.5 w-20" />
          <div className="sk mt-7 h-8 w-56" />
        </div>
      </div>
      <div className="mx-auto max-w-xl space-y-3 px-5 pt-6">
        <div className="grid grid-cols-2 gap-3">
          <div className="sk h-24" />
          <div className="sk h-24" />
        </div>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="ed-card flex items-center gap-3.5 p-4">
            <div className="sk h-12 w-12 shrink-0 !rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="sk h-3 w-2/5" />
              <div className="sk h-2.5 w-4/5" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
