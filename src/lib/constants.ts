import type { ComplaintStatus, OrderStatus, PaymentStatus } from "@/types";

export const STORE_DEFAULT_UPI =
  process.env.NEXT_PUBLIC_DEFAULT_UPI_ID || "shubhammaheshwari14@ybl";

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: "Pending Payment",
  payment_successful: "Payment Successful",
  confirmed: "Order Confirmed",
  preparing: "Preparing Order",
  ready_for_pickup: "Ready for Pickup",
  picked_up: "Picked Up",
  cancelled: "Cancelled",
  refund_pending: "Refund Pending",
  refunded: "Refunded",
};

export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  pending_payment: "bg-amber-100 text-amber-800",
  payment_successful: "bg-emerald-100 text-emerald-800",
  confirmed: "bg-blue-100 text-blue-800",
  preparing: "bg-indigo-100 text-indigo-800",
  ready_for_pickup: "bg-purple-100 text-purple-800",
  picked_up: "bg-green-100 text-green-800",
  cancelled: "bg-gray-200 text-gray-700",
  refund_pending: "bg-orange-100 text-orange-800",
  refunded: "bg-teal-100 text-teal-800",
};

/** Statuses the vendor can set manually (payment-driven ones are automatic). */
export const ADMIN_SETTABLE_STATUSES: OrderStatus[] = [
  "confirmed",
  "preparing",
  "ready_for_pickup",
  "picked_up",
  "cancelled",
];

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: "Pending",
  paid: "Paid",
  failed: "Failed",
  refund_pending: "Refund Pending",
  refunded: "Refunded",
};

export const PAYMENT_STATUS_COLORS: Record<PaymentStatus, string> = {
  pending: "bg-amber-100 text-amber-800",
  paid: "bg-emerald-100 text-emerald-800",
  failed: "bg-red-100 text-red-800",
  refund_pending: "bg-orange-100 text-orange-800",
  refunded: "bg-teal-100 text-teal-800",
};

export const COMPLAINT_STATUS_LABELS: Record<ComplaintStatus, string> = {
  new: "New",
  in_review: "In Review",
  processing: "Processing",
  resolved: "Resolved",
  closed: "Closed",
};

export const COMPLAINT_STATUS_COLORS: Record<ComplaintStatus, string> = {
  new: "bg-rose-100 text-rose-700",
  in_review: "bg-amber-100 text-amber-800",
  processing: "bg-blue-100 text-blue-800",
  resolved: "bg-emerald-100 text-emerald-800",
  closed: "bg-gray-200 text-gray-700",
};

export const COMPLAINT_CATEGORIES: { value: string; label: string }[] = [
  { value: "complaint", label: "Complaint" },
  { value: "product_query", label: "Product-related Query" },
  { value: "payment_issue", label: "Payment Issue" },
  { value: "order_issue", label: "Order-related Issue" },
  { value: "refund_request", label: "Refund Request" },
  { value: "feedback", label: "General Feedback" },
  { value: "suggestion", label: "Suggestion" },
];

export const ANNOUNCEMENT_TYPES: { value: string; label: string }[] = [
  { value: "general", label: "General Message" },
  { value: "holiday", label: "Holiday Announcement" },
  { value: "offer", label: "Special Offer" },
  { value: "timing", label: "Store Timing Update" },
  { value: "new_product", label: "New Product Announcement" },
  { value: "important", label: "Important Notification" },
];

export const AD_POSITIONS: { value: "hero" | "strip" | "sidebar"; label: string }[] = [
  { value: "hero", label: "Homepage Hero Banner" },
  { value: "strip", label: "Homepage Promo Strip" },
  { value: "sidebar", label: "Product Sidebar" },
];
