"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

import { useAuth } from "@/context/AuthContext";
import { apiRequest, ApiError } from "@/lib/api";

export interface CartItemView {
  product_id: string;
  name: string;
  image_url: string | null;
  unit_price: number;
  quantity: number;
  line_total: number;
  in_stock: boolean;
}

interface CartView {
  items: CartItemView[];
  subtotal: number;
}

interface CartContextValue {
  items: CartItemView[];
  subtotal: number;
  itemCount: number;
  isLoading: boolean;
  error: string | null;
  addItem: (productId: string, quantity?: number) => Promise<void>;
  updateQuantity: (productId: string, quantity: number) => Promise<void>;
  removeItem: (productId: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { token } = useAuth();
  const [items, setItems] = useState<CartItemView[]>([]);
  const [subtotal, setSubtotal] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!token) {
      setItems([]);
      setSubtotal(0);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiRequest<CartView>("/cart", { token });
      setItems(data.items);
      setSubtotal(data.subtotal);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load your cart.");
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const addItem = useCallback(
    async (productId: string, quantity = 1) => {
      if (!token) throw new ApiError(401, "Please log in to add items to your cart.");
      const data = await apiRequest<CartView>("/cart/items", {
        method: "POST",
        token,
        body: { product_id: productId, quantity },
      });
      setItems(data.items);
      setSubtotal(data.subtotal);
    },
    [token]
  );

  const updateQuantity = useCallback(
    async (productId: string, quantity: number) => {
      if (!token) return;
      const data = await apiRequest<CartView>(`/cart/items/${productId}`, {
        method: "PATCH",
        token,
        body: { quantity },
      });
      setItems(data.items);
      setSubtotal(data.subtotal);
    },
    [token]
  );

  const removeItem = useCallback(
    async (productId: string) => {
      if (!token) return;
      const data = await apiRequest<CartView>(`/cart/items/${productId}`, {
        method: "DELETE",
        token,
      });
      setItems(data.items);
      setSubtotal(data.subtotal);
    },
    [token]
  );

  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        subtotal,
        itemCount,
        isLoading,
        error,
        addItem,
        updateQuantity,
        removeItem,
        refresh,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
