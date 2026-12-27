import Link from "next/link";

const QUICK_LINKS = [
  { href: "/computers-laptops-kolhapur", label: "Computers & Laptops" },
  { href: "/computer-hardware-peripherals-kolhapur", label: "Hardware & Peripherals" },
  { href: "/networking-wifi-lan-kolhapur", label: "Networking & Wi-Fi" },
  { href: "/genuine-software-microsoft-office-kolhapur", label: "Microsoft & AVG Software" },
  { href: "/services/bulk-quotes-schools-offices-clinics", label: "Bulk Quotes" },
];

export default function NotFoundPage() {
  return (
    <main
      id="main-content"
      className="flex min-h-screen flex-col items-center justify-center bg-[#0b1220] px-4 py-16 text-center text-white"
    >
      <p className="text-xs font-bold uppercase tracking-widest text-[#f07832]">
        404 · Page Not Found
      </p>
      <h1 className="mt-3 font-display text-4xl font-extrabold sm:text-5xl">
        Shree Enterprises — Kolhapur
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-300">
        The page you requested could not be found. Return to our homepage or explore computers,
        hardware, networking gear, and genuine software in Rajarampuri.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center rounded-xl bg-[#c62828] px-6 text-sm font-bold text-white hover:bg-[#a71f1f]"
        >
          Go to Homepage
        </Link>
        <Link
          href="/contact"
          className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-700 px-6 text-sm font-bold text-white hover:border-slate-500 hover:bg-white/5"
        >
          Contact Store
        </Link>
      </div>

      <nav aria-label="Helpful store sections" className="mt-10 max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Popular Sections
        </p>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {QUICK_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex min-h-[40px] items-center rounded-full border border-slate-700 bg-slate-900/70 px-4 text-xs font-semibold text-slate-200 hover:border-[#f07832] hover:text-white"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </nav>
    </main>
  );
}
