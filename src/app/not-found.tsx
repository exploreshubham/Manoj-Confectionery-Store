import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-cream px-4 text-center">
      <div>
        <p className="font-display text-6xl font-bold text-cocoa-300">404</p>
        <h1 className="mt-4 font-display text-2xl font-bold text-cocoa-900">Page not found</h1>
        <p className="mt-2 text-sm text-cocoa-500">The page you are looking for does not exist or has moved.</p>
        <Link href="/" className="btn-primary mt-6">Back to store</Link>
      </div>
    </main>
  );
}
