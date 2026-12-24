"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from "react";

export interface CartLine {
  productId: string;
  slug: string;
  name: string;
  brand: string | null;
  image: string | null;
  mrp: number;
  price: number;
  stock: number;
  quantity: number;
  weight: string | null;
}

type Action =
  | { type: "add"; line: Omit<CartLine, "quantity">; quantity?: number }
  | { type: "setQty"; productId: string; quantity: number }
  | { type: "remove"; productId: string }
  | { type: "clear" }
  | { type: "hydrate"; lines: CartLine[] };

const STORAGE_KEY = "mcs-cart-v1";

function reducer(state: CartLine[], action: Action): CartLine[] {
  switch (action.type) {
    case "hydrate":
      return action.lines;
    case "add": {
      const existing = state.find((l) => l.productId === action.line.productId);
      const add = action.quantity ?? 1;
      if (existing) {
        const qty = Math.min(existing.quantity + add, Math.max(existing.stock, 0));
        return state.map((l) => (l.productId === action.line.productId ? { ...l, ...action.line, quantity: qty } : l));
      }
      const qty = Math.min(add, Math.max(action.line.stock, 0));
      if (qty <= 0) return state;
      return [...state, { ...action.line, quantity: qty }];
    }
    case "setQty":
      return state
        .map((l) =>
          l.productId === action.productId
            ? { ...l, quantity: Math.max(0, Math.min(action.quantity, l.stock)) }
            : l,
        )
        .filter((l) => l.quantity > 0);
    case "remove":
      return state.filter((l) => l.productId !== action.productId);
    case "clear":
      return [];
    default:
      return state;
  }
}

interface CartContextValue {
  lines: CartLine[];
  count: number;
  subtotal: number;
  savings: number;
  add: (line: Omit<CartLine, "quantity">, quantity?: number) => void;
  setQuantity: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
  quantityOf: (productId: string) => number;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, dispatch] = useReducer(reducer, []);

  // Hydrate from localStorage after mount (avoids SSR mismatch).
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) dispatch({ type: "hydrate", lines: JSON.parse(raw) as CartLine[] });
    } catch {
      /* ignore corrupt storage */
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      /* storage may be unavailable (private mode) */
    }
  }, [lines]);

  const add = useCallback((line: Omit<CartLine, "quantity">, quantity?: number) => dispatch({ type: "add", line, quantity }), []);
  const setQuantity = useCallback((productId: string, quantity: number) => dispatch({ type: "setQty", productId, quantity }), []);
  const remove = useCallback((productId: string) => dispatch({ type: "remove", productId }), []);
  const clear = useCallback(() => dispatch({ type: "clear" }), []);

  const value = useMemo<CartContextValue>(() => {
    const count = lines.reduce((n, l) => n + l.quantity, 0);
    const subtotal = lines.reduce((n, l) => n + l.price * l.quantity, 0);
    const mrpTotal = lines.reduce((n, l) => n + l.mrp * l.quantity, 0);
    return {
      lines,
      count,
      subtotal: Math.round(subtotal * 100) / 100,
      savings: Math.round((mrpTotal - subtotal) * 100) / 100,
      add,
      setQuantity,
      remove,
      clear,
      quantityOf: (id) => lines.find((l) => l.productId === id)?.quantity ?? 0,
    };
  }, [lines, add, setQuantity, remove, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
