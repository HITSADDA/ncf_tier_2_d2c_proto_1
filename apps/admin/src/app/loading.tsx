export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-48 animate-pulse rounded-md bg-muted" />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {["a", "b", "c", "d"].map((key) => (
          <div key={key} className="h-28 animate-pulse rounded-xl border bg-card" />
        ))}
      </div>
      <div className="h-96 animate-pulse rounded-xl border bg-card" />
    </div>
  );
}
