"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SwitchTheme } from "~~/components/SwitchTheme";
import { RainbowKitCustomConnectButton } from "~~/components/scaffold-eth";
import { Stickers } from "~~/components/ui/Stickers";
import { PixelBadge, PixelButton } from "~~/components/ui/pixel";
import { useTargetNetwork } from "~~/hooks/scaffold-eth";

const navItems = [
  { label: "Home", href: "/" },
  { label: "Marketplace", href: "/marketplace" },
  { label: "Console", href: "/console" },
];

export const Header = () => {
  const pathname = usePathname();
  const { targetNetwork } = useTargetNetwork();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-[var(--px-white)] border-b-2 border-[var(--px-outline)] transition-colors duration-200">
      <div className="section-max flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-10">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 relative border-2 border-[var(--px-outline)] shadow-[2px_2px_0px_var(--px-outline)] transition-transform group-hover:translate-x-1">
              <Image alt="AutonomyX" src="/ax-logo.svg" fill className="p-1 dark:invert" />
            </div>
            <div className="font-black text-xl tracking-tight uppercase font-pixel text-[var(--px-black)]">
              AutonomyX
            </div>
          </Link>
          <nav className="hidden md:flex items-center gap-6">
            {navItems.map(item => {
              const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`text-sm font-bold uppercase tracking-wide transition-all hover:underline decoration-2 underline-offset-4 ${
                    active ? "text-[var(--px-black)] underline" : "text-neutral-500 hover:text-[var(--px-black)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-4">
          <SwitchTheme className="mr-2" />
          <PixelBadge className="hidden sm:inline-flex !bg-[var(--px-white)] !text-[var(--px-black)] !border-[var(--px-outline)] shadow-none text-[10px]">
            <span className="w-2 h-2 bg-green-500 border border-[var(--px-outline)] inline-block mr-2 animate-pulse" />
            {targetNetwork.name}
          </PixelBadge>
          <RainbowKitCustomConnectButton />
          <div className="md:hidden">
            <button
              className="p-2 border-2 border-[var(--px-outline)] shadow-[2px_2px_0px_var(--px-outline)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all bg-[var(--px-white)]"
              onClick={() => setOpen(!open)}
            >
              <div className="space-y-1.5">
                <span
                  className={`block w-6 h-0.5 bg-[var(--px-black)] transition-transform ${open ? "rotate-45 translate-y-2" : ""}`}
                />
                <span
                  className={`block w-6 h-0.5 bg-[var(--px-black)] transition-opacity ${open ? "opacity-0" : ""}`}
                />
                <span
                  className={`block w-6 h-0.5 bg-[var(--px-black)] transition-transform ${open ? "-rotate-45 -translate-y-2" : ""}`}
                />
              </div>
            </button>
          </div>
          <div className="hidden md:block">
            <Link href="/console">
              {/* Reduced text size to text-xs to balance the wide pixel font */}
              <PixelButton className="py-2 px-6 text-xs shadow-[4px_4px_0px_var(--px-outline)]">
                Launch Console
              </PixelButton>
            </Link>
          </div>
        </div>
      </div>
      {open && (
        <div className="md:hidden bg-[var(--px-white)] px-4 pb-6 shadow-[0_10px_0_var(--px-outline)] absolute w-full left-0 border-b-2 border-[var(--px-outline)] z-50">
          <div className="flex flex-col gap-2 mt-4">
            {navItems.map(item => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={`px-4 py-3 border-2 border-transparent text-sm font-bold uppercase ${
                  pathname === item.href
                    ? "bg-[var(--px-black)] text-[var(--px-white)] border-[var(--px-outline)]"
                    : "text-neutral-600 hover:bg-[var(--px-soft)] border-[var(--px-outline)]"
                }`}
              >
                {item.label}
              </Link>
            ))}
            <div className="h-px bg-[var(--px-black)] my-2 border-dashed border-t-2"></div>
            <Link href="/console" onClick={() => setOpen(false)} className="mt-2">
              <PixelButton className="w-full text-xs">Launch Console</PixelButton>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
};
