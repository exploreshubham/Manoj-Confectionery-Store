"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LogOut, Menu, Package, Search, ShoppingBag, User, X } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { cn } from "@/lib/utils";

interface HeaderProps {
  storeName: string;
  categories: { id: string; name: string; slug: string }[];
  user: { email: string | null; name: string | null } | null;
  announcements?: { id: string; message: string }[];
}

export function Header({ storeName, categories, user, announcements = [] }: HeaderProps) {
  const { count } = useCart();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<{ id: string; name: string; slug: string }[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (q.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/products/search?q=${encodeURIComponent(q.trim())}`);
        if (res.ok) setSuggestions(await res.json());
      } catch {
        /* ignore */
      }
    }, 250);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [q]);

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    setShowSuggestions(false);
    setOpen(false);
    router.push(q.trim() ? `/products?search=${encodeURIComponent(q.trim())}` : "/products");
  }

  return (
    <header className="sticky top-0 z-40 border-b border-cocoa-100 bg-cream/95 backdrop-blur">
      {announcements.length > 0 && (
        <div className="overflow-hidden bg-cocoa-900 py-2 text-center text-xs font-medium text-cream sm:text-sm">
          <div className="container-x flex items-center justify-center gap-2">
            <span className="inline-block h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-gold-400" />
            <span className="truncate">{announcements[0].message}</span>
          </div>
        </div>
      )}

      <div className="container-x flex h-16 items-center gap-3 sm:h-20 sm:gap-5">
        <button
          className="rounded-lg p-2 text-cocoa-700 lg:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle menu"
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>

        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-cocoa-800 font-display text-lg font-bold text-gold-400 shadow-sm sm:h-11 sm:w-11">
            M
          </span>
          <span className="hidden flex-col leading-tight sm:flex">
            <span className="font-display text-lg font-bold tracking-tight text-cocoa-900">{storeName}</span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-600">Sweets &amp; Snacks</span>
          </span>
        </Link>

        <form onSubmit={submitSearch} className="relative hidden flex-1 md:block">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa-400" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setShowSuggestions(true);
            }}
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
            placeholder="Search chocolates, biscuits, namkeen..."
            className="w-full rounded-full border border-cocoa-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-cocoa-500 focus:ring-2 focus:ring-cocoa-500/20"
          />
          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-cocoa-100 bg-white shadow-soft">
              {suggestions.map((s) => (
                <Link
                  key={s.id}
                  href={`/products/${s.slug}`}
                  className="flex items-center gap-2 px-4 py-2.5 text-sm text-cocoa-800 hover:bg-cocoa-50"
                >
                  <Search className="h-3.5 w-3.5 text-cocoa-400" /> {s.name}
                </Link>
              ))}
            </div>
          )}
        </form>

        <nav className="ml-auto flex items-center gap-1 sm:gap-2">
          <Link href="/products" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-cocoa-700 hover:bg-cocoa-50 lg:block">
            Shop
          </Link>
          {user ? (
            <>
              <Link href="/orders" className="hidden items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-cocoa-700 hover:bg-cocoa-50 sm:flex">
                <Package className="h-4 w-4" /> Orders
              </Link>
              <Link href="/account" className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-cocoa-700 hover:bg-cocoa-50" title={user.email ?? "Account"}>
                <User className="h-5 w-5" />
                <span className="hidden max-w-[90px] truncate lg:inline">{user.name || "Account"}</span>
              </Link>
            </>
          ) : (
            <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-semibold text-cocoa-700 hover:bg-cocoa-50">
              Login
            </Link>
          )}
          <Link href="/cart" className="relative rounded-lg p-2 text-cocoa-800 hover:bg-cocoa-50" aria-label="Cart">
            <ShoppingBag className="h-6 w-6" />
            {count > 0 && (
              <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-berry px-1 text-[11px] font-bold text-white">
                {count > 99 ? "99+" : count}
              </span>
            )}
          </Link>
        </nav>
      </div>

      {/* Category strip (desktop) */}
      <div className="hidden border-t border-cocoa-100 lg:block">
        <div className="container-x no-scrollbar flex items-center gap-1 overflow-x-auto py-2">
          <Link href="/products" className="rounded-full px-3 py-1.5 text-xs font-semibold text-cocoa-800 hover:bg-cocoa-100">
            All Products
          </Link>
          {categories.map((c) => (
            <Link key={c.id} href={`/category/${c.slug}`} className="whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium text-cocoa-600 hover:bg-cocoa-100 hover:text-cocoa-900">
              {c.name}
            </Link>
          ))}
        </div>
      </div>

      {/* Mobile drawer */}
      <div className={cn("border-t border-cocoa-100 bg-white lg:hidden", open ? "block" : "hidden")}>
        <div className="container-x space-y-3 py-4">
          <form onSubmit={submitSearch} className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search products..."
              className="w-full rounded-full border border-cocoa-200 bg-cream py-2.5 pl-10 pr-4 text-sm outline-none"
            />
          </form>
          <div className="grid grid-cols-2 gap-1.5">
            {categories.map((c) => (
              <Link key={c.id} href={`/category/${c.slug}`} onClick={() => setOpen(false)} className="rounded-lg bg-cocoa-50 px-3 py-2 text-sm font-medium text-cocoa-800">
                {c.name}
              </Link>
            ))}
          </div>
          <div className="flex gap-2 pt-1">
            <Link href="/orders" onClick={() => setOpen(false)} className="btn-secondary flex-1 btn-sm"><Package className="h-4 w-4" /> My Orders</Link>
            {user ? (
              <Link href="/account" onClick={() => setOpen(false)} className="btn-primary flex-1 btn-sm"><User className="h-4 w-4" /> Account</Link>
            ) : (
              <Link href="/login" onClick={() => setOpen(false)} className="btn-primary flex-1 btn-sm"><User className="h-4 w-4" /> Login</Link>
            )}
          </div>
          {user && (
            <form action="/auth/signout" method="post">
              <button className="flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium text-cocoa-500 hover:text-red-600">
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </button>
            </form>
          )}
        </div>
      </div>
    </header>
  );
}
