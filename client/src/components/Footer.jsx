export default function Footer() {
  return (
    <footer className="mt-auto border-t border-stone-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-stone-500 sm:flex-row sm:px-6">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-stone-800">LumosCart</span>
          <span>&middot;</span>
          <span>Role-Based E-Commerce Platform</span>
        </div>
        <p>Payments powered by Razorpay Test Mode &middot; Prices in INR</p>
      </div>
    </footer>
  );
}
