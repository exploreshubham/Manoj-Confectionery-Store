export type OrderStatus =
  | "pending_payment"
  | "payment_successful"
  | "confirmed"
  | "preparing"
  | "ready_for_pickup"
  | "picked_up"
  | "cancelled"
  | "refund_pending"
  | "refunded";

export type PaymentStatus = "pending" | "paid" | "failed" | "refund_pending" | "refunded";
export type ComplaintStatus = "new" | "in_review" | "processing" | "resolved" | "closed";

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface Brand {
  id: string;
  name: string;
  logo_url: string | null;
  is_active: boolean;
}

export interface ProductImage {
  id: string;
  product_id: string;
  url: string;
  alt: string | null;
  sort_order: number;
  is_primary: boolean;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  category_id: string | null;
  brand_id: string | null;
  mrp: number;
  selling_price: number;
  discount_percent: number;
  sku: string | null;
  barcode: string | null;
  weight: string | null;
  stock_quantity: number;
  low_stock_threshold: number;
  is_featured: boolean;
  is_active: boolean;
  rating_avg: number;
  rating_count: number;
  sold_count: number;
  created_at: string;
  categories?: Pick<Category, "id" | "name" | "slug"> | null;
  brands?: Pick<Brand, "id" | "name"> | null;
  product_images?: ProductImage[];
}

export interface CartItem {
  id: string;
  cart_id: string;
  product_id: string;
  quantity: number;
  products: Product;
}

export interface Customer {
  id: string;
  full_name: string;
  mobile: string | null;
  address: string | null;
  city: string | null;
  pincode: string | null;
  created_at: string;
  email?: string | null;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  brand_name: string | null;
  sku: string | null;
  image_url: string | null;
  mrp: number;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface Order {
  id: string;
  order_number: string;
  customer_id: string | null;
  customer_name: string;
  customer_mobile: string;
  customer_address: string;
  customer_city: string;
  customer_pincode: string;
  subtotal: number;
  discount_total: number;
  coupon_code: string | null;
  total_amount: number;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method: string | null;
  pickup_code: string | null;
  notes: string | null;
  placed_at: string;
  picked_up_at: string | null;
  cancelled_at: string | null;
  order_items?: OrderItem[];
  payments?: Payment[];
  invoices?: Invoice[];
}

export interface Payment {
  id: string;
  order_id: string;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  amount: number;
  method: string | null;
  status: PaymentStatus;
  verified_at: string | null;
  created_at: string;
}

export interface Invoice {
  id: string;
  order_id: string;
  invoice_number: string;
  invoice_date: string;
  gst_enabled: boolean;
  gstin: string | null;
  shop_snapshot: StoreSnapshot;
}

export interface StoreSnapshot {
  store_name: string;
  address: string;
  mobile: string;
  email: string;
  logo_url: string | null;
  gst_enabled: boolean;
  gstin: string | null;
  gst_rate: number;
  invoice_prefix: string;
  footer_note: string;
}

export interface StoreSettings {
  id: number;
  store_name: string;
  logo_url: string | null;
  address: string;
  mobile: string;
  email: string;
  upi_id: string;
  opening_hours: string;
  closing_hours: string;
  social_links: Record<string, string>;
  pickup_instructions: string;
  min_order_amount: number;
  gst_enabled: boolean;
  gstin: string | null;
  gst_rate: number;
  invoice_prefix: string;
  invoice_footer_note: string;
}

export interface Complaint {
  id: string;
  ticket_number: string;
  customer_id: string | null;
  customer_name: string;
  mobile: string;
  order_id: string | null;
  category: string;
  subject: string;
  description: string;
  image_url: string | null;
  status: ComplaintStatus;
  admin_reply: string | null;
  created_at: string;
  complaint_replies?: ComplaintReply[];
  orders?: { order_number: string } | null;
}

export interface ComplaintReply {
  id: string;
  complaint_id: string;
  author_type: "customer" | "admin";
  message: string;
  created_at: string;
}

export interface Notification {
  id: string;
  audience: "admin" | "customer";
  customer_id: string | null;
  type: string;
  title: string;
  message: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export interface Advertisement {
  id: string;
  title: string;
  description: string | null;
  discount_text: string | null;
  image_url: string | null;
  link_url: string | null;
  position: "hero" | "strip" | "sidebar";
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  sort_order: number;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  type: string;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
}

export interface Coupon {
  id: string;
  code: string;
  description: string | null;
  discount_type: "percent" | "flat";
  discount_value: number;
  min_order_amount: number;
  max_discount: number | null;
  usage_limit: number | null;
  used_count: number;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
}
