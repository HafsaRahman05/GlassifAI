export type UserRole = "customer" | "admin";

export interface Address {
  label: string;
  line1: string;
  city: string;
  postal_code: string;
  phone: string;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  addresses: Address[];
}

export interface Product {
  _id: string;
  name: string;
  description: string;
  price: number;
  discount_price: number | null;
  category: string;
  gender: "men" | "women" | "unisex";
  frame_shape: string;
  frame_width: string;
  frame_color: string;
  material: string;
  style: string;
  brand: string;
  image_urls: string[];
  tryon_image_url: string | null;
  /** Optional .glb 3D model for realistic try-on; falls back to tryon_image_url. */
  tryon_model_url?: string | null;
  stock: number;
  rating_avg: number;
  rating_count: number;
  created_at: string;
}

export interface ProductListResponse {
  items: Product[];
  total: number;
  page: number;
  page_size: number;
}

export interface OrderItem {
  product_id: string;
  name: string;
  price: number;
  quantity: number;
}

export type OrderStatus = "processing" | "shipped" | "out_for_delivery" | "delivered";

export interface StatusEvent {
  status: OrderStatus;
  timestamp: string;
}

export interface Order {
  _id: string;
  user_id: string;
  items: OrderItem[];
  total_amount: number;
  shipping_address: Address;
  status: OrderStatus;
  status_history: StatusEvent[];
  created_at: string;
  updated_at: string;
}
export interface Review {
  _id: string;
  user_id: string;
  user_name: string;
  product_id: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface ProductFilters {
  category?: string;
  frame_shape?: string;
  frame_color?: string;
  gender?: string;
  price_min?: number;
  price_max?: number;
  search?: string;
  sort?: string;
  page?: number;
  page_size?: number;
}