import React from "react";
import Link from "next/link";

export const Footer = () => {
  return (
    <footer className="border-t border-[var(--px-outline)] bg-[var(--px-white)] text-[var(--px-black)]">
      <div className="section-max px-4 py-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-sm">
          <Link href="/marketplace" className="underline decoration-2">
            Marketplace
          </Link>
          <Link href="/console" className="underline decoration-2">
            Developer Console
          </Link>
          <Link href="/enterprise" className="underline decoration-2">
            Enterprise
          </Link>
        </div>
        <div className="text-sm text-neutral-700 dark:text-neutral-400 flex items-center gap-2">
          <span>Built for x402 · ERC-8004</span>
        </div>
      </div>
    </footer>
  );
};
