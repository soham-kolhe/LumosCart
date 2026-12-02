export default function ProductSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs animate-pulse"
        >
          <div className="aspect-[4/3] w-full bg-stone-200" />
          <div className="space-y-3 p-5">
            <div className="flex justify-between gap-3">
              <div className="h-4 w-2/3 rounded bg-stone-200" />
              <div className="h-4 w-16 rounded bg-stone-200" />
            </div>
            <div className="h-3 w-1/3 rounded bg-stone-200" />
            <div className="h-3 w-full rounded bg-stone-200" />
            <div className="h-9 w-full rounded-lg bg-stone-200 pt-2" />
          </div>
        </div>
      ))}
    </div>
  );
}
