import { createContext, useContext, useEffect, useState } from 'react';

const CartContext = createContext(null);
const KEY = 'pfu_cart_v1';
const MAX = 10;

// The cart only remembers WHAT and HOW MANY. Real prices and availability come from the server.
const load = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(saved)
      ? saved.filter((i) => Number.isInteger(i.variantId) && i.quantity > 0)
      : [];
  } catch {
    return [];
  }
};

export function CartProvider({ children }) {
  const [items, setItems] = useState(load);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(items));
  }, [items]);

  const add = (item) =>
    setItems((prev) => {
      const found = prev.find((i) => i.variantId === item.variantId);
      if (found) {
        return prev.map((i) =>
          i.variantId === item.variantId
            ? { ...i, quantity: Math.min(i.quantity + item.quantity, MAX) }
            : i
        );
      }
      return [...prev, { ...item, quantity: Math.min(item.quantity, MAX) }];
    });

  const setQuantity = (variantId, quantity) =>
    setItems((prev) =>
      prev.map((i) =>
        i.variantId === variantId ? { ...i, quantity: Math.max(1, Math.min(MAX, quantity)) } : i
      )
    );

  const remove = (variantId) => setItems((prev) => prev.filter((i) => i.variantId !== variantId));
  const clear = () => setItems([]);
  const count = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <CartContext.Provider value={{ items, add, setQuantity, remove, clear, count }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
