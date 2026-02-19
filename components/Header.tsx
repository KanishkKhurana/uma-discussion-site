"use client";

import Image from "next/image";
import Link from "next/link";
import { WalletButton } from "./WalletButton";

export function Header() {
  return (
    <header
      className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-grey-100"
      style={{ height: "var(--header-height)" }}
    >
      <div className="max-w-page mx-auto px-4 h-full flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <Image src="/logo.png" alt="UMA" width={32} height={32} className="rounded-full" />
          <span className="font-semibold text-lg text-black">
            UMA Discussions
          </span>
        </Link>

        <nav className="flex items-center gap-4">
          <Link
            href="/"
            className="text-sm text-grey-800 hover:text-black transition-colors hidden sm:block"
          >
            Votes
          </Link>
          <WalletButton />
        </nav>
      </div>
    </header>
  );
}
