"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { toast } from "sonner";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function ReviewForm({ productId, loggedIn }: { productId: string; loggedIn: boolean }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!loggedIn) return;
    setBusy(true);
    const supabase = createSupabaseBrowserClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error("Please log in first");
      setBusy(false);
      return;
    }
    const { error } = await supabase.from("product_reviews").upsert(
      { product_id: productId, customer_id: user.id, rating, comment: comment.trim() || null },
      { onConflict: "product_id,customer_id" },
    );
    setBusy(false);
    if (error) toast.error("Could not submit review");
    else {
      toast.success("Thanks for your review!");
      setComment("");
    }
  }

  return (
    <form onSubmit={submit} className="card mt-6 space-y-3 p-5">
      <p className="text-sm font-semibold text-cocoa-900">Write a review</p>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" onClick={() => setRating(n)} aria-label={`${n} stars`}>
            <Star className={`h-6 w-6 ${n <= rating ? "fill-gold-500 text-gold-500" : "text-cocoa-200"}`} />
          </button>
        ))}
      </div>
      <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} className="input" placeholder="Share your experience..." maxLength={500} />
      <button disabled={busy} className="btn-primary btn-sm">{busy ? "Submitting..." : "Submit review"}</button>
    </form>
  );
}
