import type { ReactNode } from "react";

export function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-cream px-4 py-10">
      <div className="w-full max-w-md animate-slide-up rounded-2xl bg-white p-8 shadow-soft">
        <div className="mb-6 text-center">
          <p className="font-display text-2xl font-bold text-cocoa-800">Manoj Confectionery Store</p>
          <h1 className="mt-4 text-xl font-semibold text-cocoa-900">{title}</h1>
          <p className="mt-1 text-sm text-cocoa-500">{subtitle}</p>
        </div>
        {children}
      </div>
    </main>
  );
}
