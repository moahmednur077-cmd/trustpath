"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, LayoutDashboard, LogOut } from "lucide-react";
import { Logo } from "@/components/tp/logo";
import { Avatar } from "@/components/tp/avatar";
import { cn } from "@/lib/utils";

export function UserMenu({ name, role, onSignOut }: { name: string; role: string; onSignOut: () => void }) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-xl p-1.5 pr-2.5 transition hover:bg-navy/5"
      >
        <Avatar name={name} size="sm" />
        <span className="hidden text-left leading-tight sm:block">
          <span className="block text-sm font-semibold text-navy">{name}</span>
          <span className="block text-xs capitalize text-slate-500">{role}</span>
        </span>
        <ChevronDown className={cn("h-4 w-4 text-slate-500 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lift">
          <div className="px-3 py-2 sm:hidden">
            <p className="text-sm font-semibold text-navy">{name}</p>
            <p className="text-xs capitalize text-slate-500">{role}</p>
          </div>
          <Link role="menuitem" href="/dashboard" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-base text-slate-700 hover:bg-slate-50" onClick={() => setOpen(false)}>
            <LayoutDashboard className="h-4 w-4" aria-hidden /> Dashboard
          </Link>
          <button role="menuitem" type="button" onClick={onSignOut} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-base text-slate-700 hover:bg-slate-50">
            <LogOut className="h-4 w-4" aria-hidden /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export function TopBar({ user, onSignOut }: { user?: { name: string; role: string } | null; onSignOut?: () => void }) {
  const pathname = usePathname();
  const links = user ? [{ href: "/dashboard", label: "Dashboard" }] : [];
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Logo href={user ? "/dashboard" : "/"} />
          <nav className="hidden items-center gap-1 sm:flex" aria-label="Main">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={cn("rounded-lg px-3 py-2 text-base font-medium transition", pathname.startsWith(l.href) ? "bg-navy/5 text-navy" : "text-slate-600 hover:text-navy")}
              >
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
        {user && onSignOut && <UserMenu name={user.name} role={user.role} onSignOut={onSignOut} />}
      </div>
    </header>
  );
}
