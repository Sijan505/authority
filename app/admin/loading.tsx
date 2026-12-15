/**
 * Shown the moment an admin page is clicked, while its data comes from the server, so the
 * console never looks stuck. The sidebar stays in place (it belongs to the layout).
 */
export default function AdminLoading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="space-y-6">
      <div className="space-y-3">
        <div className="sk h-3 w-24" />
        <div className="sk h-8 w-64" />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sk h-24" />
        <div className="sk h-24" />
        <div className="sk h-24" />
      </div>
      <div className="space-y-2">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="sk h-14" />
        ))}
      </div>
    </div>
  );
}
