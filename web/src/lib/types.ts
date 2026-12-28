// أنواع البيانات المشتركة بين الواجهة وواجهة الـ API

export type Role = 'admin' | 'agency' | 'customer';

export interface Variant {
  id: number;
  product_id: number;
  size: string;
  color: string;
  color_hex?: string | null;
  sku?: string | null;
  price_override?: number | null;
  price?: number | null;
  stock_quantity: number;
  is_available: boolean;
  is_paused: boolean;
  is_purchasable: boolean;
  status_label: string;
}

export interface Brand {
  id: number;
  name: string;
  slug: string;
  logo?: string | null;
  description?: string | null;
  is_featured?: boolean;
  products_count?: number;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  image?: string | null;
  sort_order?: number;
  products_count?: number;
}

export interface Store {
  id: number;
  user_id?: number;
  name: string;
  slug: string;
  logo?: string | null;
  description?: string | null;
  contact_name?: string | null;
  phone?: string | null;
  email?: string | null;
  city?: string | null;
  address?: string | null;
  commission_rate: number;
  status: 'pending' | 'active' | 'suspended';
  products_count?: number;
  orders_count?: number;
  user?: User | null;
  created_at?: string | null;
}

export interface User {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  role: Role;
  is_active: boolean;
  store?: Store | null;
  created_at?: string | null;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  price: number;
  compare_at_price?: number | null;
  min_price: number;
  images: string[];
  is_featured: boolean;
  is_active: boolean;
  approval_status: 'pending' | 'approved' | 'rejected';
  rejection_reason?: string | null;
  views_count: number;
  in_stock: boolean;
  available_colors: { name: string; hex?: string | null }[];
  available_sizes: string[];
  brand?: { id: number; name: string; slug: string } | null;
  category?: { id: number; name: string; slug: string } | null;
  store?: { id: number; name: string; slug: string; logo?: string | null; city?: string | null } | null;
  variants?: Variant[];
  created_at?: string;
  updated_at?: string;
}

export interface Address {
  id: number;
  label?: string | null;
  recipient_name: string;
  phone: string;
  city: string;
  district?: string | null;
  street_address: string;
  building_details?: string | null;
  is_default: boolean;
}

export interface OrderStep {
  key: string;
  label: string;
  reached: boolean;
  at?: string | null;
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  variant_id: number;
  store_id: number;
  product_name: string;
  product_slug: string;
  brand_name?: string | null;
  size: string;
  color: string;
  image?: string | null;
  unit_price: number;
  quantity: number;
  line_total: number;
  status: 'pending' | 'confirmed' | 'rejected' | 'cancelled' | string;
  status_label: string;
  rejection_reason?: string | null;
  has_return_request?: boolean;
  commission_rate?: number;
  commission_amount?: number;
  agency_earning?: number;
  created_at?: string;
}

export interface OrderHistory {
  id: number;
  status: string;
  status_label: string;
  note?: string | null;
  created_at?: string | null;
  changed_by?: number | null;
}

export interface Order {
  id: number;
  order_number: string;
  parent_id?: number | null;
  is_master: boolean;
  is_split: boolean;
  store_id?: number | null;
  status: string;
  status_label: string;
  inspection_ends_at?: string | null;
  buyer_accepted_at?: string | null;
  can_request_return?: boolean;
  dispute?: Dispute | null;
  wallet_paid?: number;
  payment_method: 'cod' | 'card' | string;
  payment_method_label: string;
  payment_status: string;
  payment_status_label: string;
  items_subtotal: number;
  discount_total: number;
  shipping_total: number;
  total: number;
  commission_total?: number;
  currency?: string;
  coupon_code?: string | null;
  shipping: { name: string; phone: string; city: string; district?: string | null; address: string };
  notes?: string | null;
  placed_at?: string | null;
  confirmed_at?: string | null;
  shipped_at?: string | null;
  delivered_at?: string | null;
  cancelled_at?: string | null;
  cancel_reason?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  steps: OrderStep[];
  can_cancel?: boolean;
  store?: { id: number; name: string; slug: string; city?: string | null; phone?: string | null } | null;
  user?: { id: number; name: string; email: string; phone?: string | null } | null;
  items?: OrderItem[];
  children?: Order[];
  histories?: OrderHistory[];
  commission?: Commission | null;
  return_requests?: ReturnRequest[];
}

export interface ReturnRequest {
  id: number;
  reference: string;
  order_id: number;
  order_number?: string | null;
  customer_order_number?: string;
  order_item_id: number;
  item?: {
    id: number;
    product_name: string;
    brand_name?: string | null;
    size: string;
    color: string;
    image?: string | null;
    unit_price: number;
    quantity: number;
  } | null;
  user?: { id: number; name: string; phone?: string | null } | null;
  store?: { id: number; name: string } | null;
  type: 'exchange' | 'return' | string;
  type_label: string;
  reason: string;
  reason_label?: string | null;
  inspection_status?: 'pending' | 'passed' | 'failed' | null;
  refund_amount?: number;
  requested_size?: string | null;
  status: string;
  status_label: string;
  agency_note?: string | null;
  admin_note?: string | null;
  timeline: { status: string; note: string; at: string; by?: string | null }[];
  created_at?: string | null;
}

export interface Commission {
  id: number;
  order_id: number;
  order_number?: string | null;
  store_id: number;
  store?: { id: number; name: string } | null;
  payment_id?: number | null;
  payment_reference?: string | null;
  base_amount: number;
  rate: number;
  amount: number;
  agency_amount: number;
  status: string;
  status_label: string;
  created_at?: string | null;
}

export interface Payment {
  id: number;
  reference: string;
  store_id: number;
  store?: { id: number; name: string } | null;
  amount: number;
  commissions_count: number;
  period_from?: string | null;
  period_to?: string | null;
  method: string;
  method_label: string;
  status: string;
  notes?: string | null;
  paid_at?: string | null;
  created_at?: string | null;
  commissions?: Commission[];
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  url?: string | null;
  data?: Record<string, unknown>;
  read_at?: string | null;
  created_at?: string | null;
}

export interface Coupon {
  id: number;
  code: string;
  description?: string | null;
  type: 'fixed' | 'percent';
  value: number;
  min_order_total: number;
  max_discount?: number | null;
  usage_limit?: number | null;
  per_user_limit: number;
  used_count: number;
  starts_at?: string | null;
  expires_at?: string | null;
  is_active: boolean;
  is_currently_active: boolean;
  created_at?: string | null;
}

export interface Settings {
  platform_name?: string;
  shipping_fee?: string | number;
  free_shipping_threshold?: string | number;
  default_commission_rate?: string | number;
  support_phone?: string;
  size_exchange_policy?: string;
  [key: string]: unknown;
}

export interface Meta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface PageItems<T> {
  items: T[];
  page: number;
  last_page: number;
}

export interface SellerTrust {
  on_time_shipping_rate: number | null;
  response_hours: number | null;
  return_rate: number | null;
  badges: string[];
}

export interface Dispute {
  id: number;
  status: 'open' | 'refunded' | 'released';
  reason: string;
  seller_response?: string | null;
  resolution_note?: string | null;
  order?: { id: number; order_number: string };
}

export interface Review {
  id: number;
  rating: number;
  body: string;
  created_at: string;
  flags?: string;
}

export const DISPUTE_STATUS = {
  open: 'نزاع مفتوح',
  refunded: 'تم رد المبلغ للمحفظة',
  released: 'تم اعتماد مستحقات الوكالة',
};

export const RETURN_REASONS = {
  size_fit: 'المقاس غير مناسب',
  damaged: 'تالفة أو معيبة',
  wrong_item: 'قطعة غير مطابقة',
  changed_mind: 'تغيير الرأي',
  other: 'سبب آخر',
};

export const WALLET_ENTRY_LABELS: Record<string, string> = {
  checkout: 'دفع طلب',
  checkout_refund: 'استرداد دفعة المحفظة',
  mock_card_refund: 'استرداد البطاقة إلى المحفظة',
  return_refund: 'استرداد مرتجع',
  dispute_refund: 'تسوية نزاع',
  compensation: 'تعويض',
  cashback: 'استرداد نقدي',
};

export interface WalletEntry {
  id: number;
  type: string;
  amount_minor: number;
  created_at: string;
}
