import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const CartContext = createContext(null);

function normalizeCartItem(item) {
  const quantity = Math.max(1, Number(item?.qty ?? item?.quantity ?? 1) || 1);
  return {
    ...item,
    qty: quantity,
    quantity,
    price: Number(item?.price ?? 0),
    seller_id: item?.seller_id || item?.user_id || null,
    seller_name: item?.seller_name || item?.store_name || item?.seller?.store_name || 'B STORE Seller',
  };
}

export function CartProvider({ children }) {
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem('b_store_cart');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed.map(normalizeCartItem) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('b_store_cart', JSON.stringify(cart));
    } catch (error) {
      console.error('Failed to save cart to storage:', error);
    }
  }, [cart]);

  const addToCart = (product, quantity = 1) => {
    if (!product?.id) return;
    const incoming = normalizeCartItem({ ...product, qty: quantity });
    setCart((previous) => {
      const existing = previous.find((item) => item.id === incoming.id);
      if (existing) {
        return previous.map((item) => item.id === incoming.id
          ? normalizeCartItem({ ...item, qty: item.qty + incoming.qty })
          : item);
      }
      return [...previous, incoming];
    });
  };

  const removeFromCart = (productId) => setCart((previous) => previous.filter((item) => item.id !== productId));

  const updateQty = (productId, quantity) => {
    const nextQty = Number(quantity);
    if (!Number.isFinite(nextQty) || nextQty <= 0) {
      removeFromCart(productId);
      return;
    }
    setCart((previous) => previous.map((item) => item.id === productId
      ? normalizeCartItem({ ...item, qty: nextQty })
      : item));
  };

  const clearCart = () => setCart([]);

  const totalAmount = useMemo(
    () => cart.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 0), 0),
    [cart]
  );
  const totalItems = useMemo(() => cart.reduce((sum, item) => sum + (Number(item.qty) || 0), 0), [cart]);
  const uniqueSellers = useMemo(
    () => [...new Set(cart.map((item) => item.seller_id).filter(Boolean))],
    [cart]
  );
  const isMultiSeller = uniqueSellers.length > 1;

  return (
    <CartContext.Provider value={{
      cart, addToCart, removeFromCart, updateQty, clearCart,
      totalAmount, totalItems, isMultiSeller, uniqueSellers,
    }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within a CartProvider');
  return context;
}
