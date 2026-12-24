"use client";

import { useState, useTransition } from "react";
import { toggleProductActiveAction, deleteProductAction } from "@/app/admin/(dashboard)/products/actions";

export function ProductToggleButtons({ id, active }: { id: string; active: boolean }) {
  const [pending, start] = useTransition();
  const [isActive, setIsActive] = useState(active);
  return (
    <>
      <button
        disabled={pending}
        onClick={() => start(async () => { await toggleProductActiveAction(id, !isActive); setIsActive(!isActive); })}
        className="btn-secondary btn-sm"
      >
        {isActive ? "Hide" : "Show"}
      </button>
      <button
        disabled={pending}
        onClick={() => {
          if (confirm("Hide this product from the store? Order history is kept.")) {
            start(async () => { await deleteProductAction(id); setIsActive(false); });
          }
        }}
        className="btn-danger btn-sm"
      >
        Delete
      </button>
    </>
  );
}
