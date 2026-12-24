import Link from "next/link";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import type { StoreSettings } from "@/types";
import { formatTime } from "@/lib/utils";

export function Footer({ settings }: { settings: StoreSettings | null }) {
  const name = settings?.store_name ?? "Manoj Confectionery Store";
  const year = new Date().getFullYear();

  return (
    <footer className="mt-20 bg-cocoa-900 text-cocoa-200">
      <div className="container-x grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-gold-500 font-display text-lg font-bold text-cocoa-900">M</span>
            <span className="font-display text-lg font-bold text-white">{name}</span>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-cocoa-300">
            Your neighbourhood sweet shop — chocolates, biscuits, namkeen, cold drinks and everyday essentials, now just a tap away.
          </p>
        </div>

        <div>
          <h4 className="mb-4 text-xs font-bold uppercase tracking-widest text-gold-400">Shop</h4>
          <ul className="space-y-2.5 text-sm">
            <li><Link href="/products" className="hover:text-white">All Products</Link></li>
            <li><Link href="/products?sort=popular" className="hover:text-white">Best Sellers</Link></li>
            <li><Link href="/products?sort=newest" className="hover:text-white">New Arrivals</Link></li>
            <li><Link href="/offers" className="hover:text-white">Offers &amp; Deals</Link></li>
            <li><Link href="/cart" className="hover:text-white">Shopping Cart</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="mb-4 text-xs font-bold uppercase tracking-widest text-gold-400">My Account</h4>
          <ul className="space-y-2.5 text-sm">
            <li><Link href="/account" className="hover:text-white">My Profile</Link></li>
            <li><Link href="/orders" className="hover:text-white">My Orders</Link></li>
            <li><Link href="/wishlist" className="hover:text-white">Wishlist</Link></li>
            <li><Link href="/support" className="hover:text-white">Help &amp; Complaints</Link></li>
            <li><Link href="/admin" className="hover:text-white">Vendor Dashboard</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="mb-4 text-xs font-bold uppercase tracking-widest text-gold-400">Visit Our Store</h4>
          <ul className="space-y-3 text-sm">
            {settings?.address && (
              <li className="flex gap-2.5"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" /><span>{settings.address}</span></li>
            )}
            {settings?.mobile && (
              <li className="flex gap-2.5"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" /><a href={`tel:${settings.mobile}`} className="hover:text-white">{settings.mobile}</a></li>
            )}
            {settings?.email && (
              <li className="flex gap-2.5"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" /><a href={`mailto:${settings.email}`} className="hover:text-white">{settings.email}</a></li>
            )}
            <li className="flex gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" />
              <span>{formatTime(settings?.opening_hours ?? "09:00")} – {formatTime(settings?.closing_hours ?? "21:00")}</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-x flex flex-col items-center justify-between gap-3 py-5 text-xs text-cocoa-400 sm:flex-row">
          <p>© {year} {name}. All rights reserved.</p>
          <p>Secure payments by Razorpay · UPI · Cards · Net Banking</p>
        </div>
      </div>
    </footer>
  );
}
