"use client";

import { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Stickers } from "~~/components/ui/Stickers";
import { PixelBadge } from "~~/components/ui/pixel";

const nav = [
  { label: "Dashboard", href: "/console" },
  { label: "Agents", href: "/console/agents" },
  { label: "Create Agent", href: "/console/agents/new" },
  { label: "Invocations", href: "/invocations" },
  { label: "Billing & Payouts", href: "/console/billing" },
  { label: "Settings", href: "/console/settings" },
];

export default function ConsoleLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="min-h-screen grid md:grid-cols-[280px_1fr] bg-[var(--px-white)]">
      <aside className="border-r-2 border-[var(--px-outline)] bg-[var(--px-soft)] p-6 md:sticky md:top-0 md:h-screen flex flex-col gap-8 animate-rise z-10 transition-colors">
        <div className="p-4 border-2 border-[var(--px-outline)] bg-[var(--px-white)] shadow-[4px_4px_0px_var(--px-outline)]">
          {/* Added !bg-black !text-white to force contrast despite default badge styles */}
          <PixelBadge className="!bg-[var(--px-black)] !text-[var(--px-white)] border-[var(--px-outline)] mb-3 font-pixel text-[8px] tracking-widest block w-fit">
            DEVELOPER CONSOLE
          </PixelBadge>
          <div className="mt-1 font-black text-lg tracking-tighter uppercase font-pixel leading-tight break-words text-[var(--px-black)]">
            AUTONOMYX
          </div>
        </div>

        <nav className="flex flex-col gap-3">
          {nav.map(item => {
            const isRoot = item.href === "/console";
            const isExact = pathname === item.href;
            const isSubPath = !isRoot && pathname.startsWith(`${item.href}/`);

            // Check if there's a more specific nav item that matches
            const hasBetterMatch = nav.some(
              other =>
                other !== item &&
                other.href.length > item.href.length &&
                (pathname === other.href || pathname.startsWith(`${other.href}/`)),
            );

            const active = isExact || (isSubPath && !hasBetterMatch);

            return (
              <Link key={item.href} href={item.href}>
                <div
                  className={`group relative border-2 px-4 py-3 transition-all ${
                    active
                      ? "bg-[var(--px-black)] text-[var(--px-white)] border-[var(--px-outline)] shadow-[4px_4px_0px_var(--px-outline)] translate-x-[-2px] translate-y-[-2px]"
                      : "bg-[var(--px-white)] text-[var(--px-black)] border-[var(--px-outline)] hover:bg-[var(--px-soft)] hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[4px_4px_0px_var(--px-outline)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold uppercase text-sm tracking-wide">{item.label}</span>
                    {active && <Stickers.ArrowRight size={14} />}
                  </div>
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto pt-6 border-t-2 border-[var(--px-outline)] border-dashed">
          <div className="text-xs font-mono text-neutral-500 dark:text-neutral-400">
            <span className="font-pixel">BUILD v0.1.2</span> <br />
            ERC-8004 · X402
          </div>
        </div>
      </aside>
      <main className="min-h-screen bg-[var(--px-white)] bg-[url('/grid-pattern.svg')]">
        {/* Top bar for mobile could go here if needed, but header handles it */}
        <div className="p-6 md:p-12 max-w-6xl mx-auto">{children}</div>
      </main>
    </div>
  );
}
