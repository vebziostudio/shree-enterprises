import { Monitor, Cpu, Wifi, ShieldCheck } from "lucide-react";
import { MotionSection } from "@/components/ui/MotionSection";
import { toHeadingId } from "@/lib/sanitize";

const FEATURES = [
  {
    icon: Monitor,
    title: "Computers & Laptops",
    desc: "Home, student, Tally billing, and office PCs and laptops.",
  },
  {
    icon: Cpu,
    title: "PC Parts & Screens",
    desc: "Intel chips, DDR RAM, NVMe SSDs, BenQ screens, and Logitech gear.",
  },
  {
    icon: Wifi,
    title: "Wi-Fi & LAN Gear",
    desc: "D-Link Wi-Fi routers, Cisco switches, and clean office LAN gear.",
  },
  {
    icon: ShieldCheck,
    title: "Licensed Software",
    desc: "Microsoft Windows, Office keys, and AVG tools for homes and offices.",
  },
];

export function FeatureStrip() {
  return (
    <MotionSection
      ariaLabelledBy="feature-strip-heading"
      className="bg-[#0f172a] py-14 text-white"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div data-gsap-reveal className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-widest text-[#f07832]">
            Core Capabilities
          </p>
          <h2 id="feature-strip-heading" className="mt-2 font-display text-2xl font-extrabold sm:text-3xl">
            Deals with all types of computers, hardware and software
          </h2>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                data-gsap-reveal
                className="group rounded-2xl border border-slate-800 bg-slate-900/70 p-6 transition-all duration-300 hover:-translate-y-1 hover:border-[#f07832]/50 hover:bg-slate-900"
              >
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#c62828]/15 text-[#f07832] transition-colors group-hover:bg-[#c62828] group-hover:text-white">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3
                  id={toHeadingId(feat.title, "feature")}
                  className="mt-4 font-display text-lg font-bold text-white"
                >
                  {feat.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </MotionSection>
  );
}
