"use client";

import { useTransition } from "react";
import { toast } from "sonner";
// import { expireUnpaidAction } from "@/app/admin/(dashboard)/orders/actions";
import { expireUnpaidAction } from "@/app/admin/(dashboard)/orders/actions";

export function ExpireUnpaidButton() {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => start(async () => {
        try {
          await expireUnpaidAction();
          toast.success("Expired unpaid orders released");
        } catch {
          toast.error("Could not expire orders");
        }
      })}
      className="btn-secondary btn-sm"
    >
      {pending ? "Releasing..." : "Release expired unpaid orders"}
    </button>
  );
}
