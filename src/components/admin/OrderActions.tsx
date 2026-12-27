"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { updateOrderStatusAction, refundOrderAction, approveUpiPaymentAction, rejectUpiPaymentAction } from "@/app/admin/(dashboard)/orders/actions";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import type { OrderStatus } from "@/types";

const NEXT: Partial<Record<OrderStatus, { status: OrderStatus; label: string }>> = {
  payment_successful: { status: "preparing", label: "Start preparing" },
  confirmed: { status: "preparing", label: "Start preparing" },
  preparing: { status: "ready_for_pickup", label: "Mark ready for pickup" },
  ready_for_pickup: { status: "picked_up", label: "Mark picked up" },
};

export function OrderActions({ orderId, status, paymentStatus, hasPendingUpi }: { orderId: string; status: OrderStatus; paymentStatus: string; hasPendingUpi?: boolean }) {
  const [pending, start] = useTransition();
  const next = NEXT[status];
  const canCancel = !["cancelled", "refunded", "picked_up", "refund_pending"].includes(status);
  const canRefund = ["refund_pending", "cancelled"].includes(status) && ["paid", "refund_pending"].includes(paymentStatus);

  function run(fn: () => Promise<void>, ok: string) {
    start(async () => {
      try {
        await fn();
        toast.success(ok);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Action failed");
      }
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      {hasPendingUpi && paymentStatus === "pending" && <><button disabled={pending} onClick={() => { if (confirm("Have you checked the bank / UPI receipt and confirmed this payment?")) run(() => approveUpiPaymentAction(orderId), "UPI payment approved"); }} className="btn-primary btn-sm">Approve UPI payment</button><button disabled={pending} onClick={() => { if (confirm("Reject this UPI transaction reference?")) run(() => rejectUpiPaymentAction(orderId), "UPI payment rejected"); }} className="btn-danger btn-sm">Reject UPI payment</button></>}
      {next && paymentStatus === "paid" && (
        <button disabled={pending} onClick={() => run(() => updateOrderStatusAction(orderId, next.status), `Marked: ${ORDER_STATUS_LABELS[next.status]}`)} className="btn-primary btn-sm">
          {next.label}
        </button>
      )}
      {canCancel && (
        <button
          disabled={pending}
          onClick={() => { if (confirm("Cancel this order? Stock will be restored and any payment marked for refund.")) run(() => updateOrderStatusAction(orderId, "cancelled"), "Order cancelled"); }}
          className="btn-danger btn-sm"
        >
          Cancel order
        </button>
      )}
      {canRefund && (
        <button
          disabled={pending}
          onClick={() => { if (confirm("Mark this order as refunded? Issue the refund in Razorpay dashboard first if paid online.")) run(() => refundOrderAction(orderId), "Marked refunded"); }}
          className="btn-gold btn-sm"
        >
          Mark refunded
        </button>
      )}
    </div>
  );
}
