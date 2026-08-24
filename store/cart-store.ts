import { create } from 'zustand';
import type { CartItem, Product } from '@/lib/types';
import type { RetailerShop } from '@/services/retailers.service';

interface CartState {
  items: CartItem[];
  clientId: string | null;
  clientName: string | null;
  paymentMethod: 'CASH' | 'BANK_TRANSFER' | 'MOBILE_MONEY' | 'CHECK';
  notes: string;

  // Selected retailer shop for this POS session
  selectedShop: RetailerShop | null;

  // Last successful sale response for receipt display
  lastSale: any | null;

  // Computed
  total: number;
  itemCount: number;

  // Actions
  addItem: (product: Product, quantity?: number) => void;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  updateUnitPrice: (productId: string, price: number) => void;
  setClient: (clientId: string, clientName: string) => void;
  setPaymentMethod: (method: CartState['paymentMethod']) => void;
  setNotes: (notes: string) => void;
  setSelectedShop: (shop: RetailerShop | null) => void;
  setLastSale: (sale: any) => void;
  clear: () => void;
  resetSession: () => void;
}

const computeTotal = (items: CartItem[]) =>
  items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);

const computeCount = (items: CartItem[]) =>
  items.reduce((sum, item) => sum + item.quantity, 0);

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  clientId: null,
  clientName: null,
  paymentMethod: 'CASH',
  notes: '',
  selectedShop: null,
  lastSale: null,
  total: 0,
  itemCount: 0,

  addItem: (product, quantity = 1) => {
    const { items } = get();
    const existing = items.find((i) => i.product.id === product.id);

    let newItems: CartItem[];
    if (existing) {
      newItems = items.map((i) =>
        i.product.id === product.id
          ? { ...i, quantity: i.quantity + quantity }
          : i,
      );
    } else {
      newItems = [...items, { product, quantity, unitPrice: product.price }];
    }

    set({ items: newItems, total: computeTotal(newItems), itemCount: computeCount(newItems) });
  },

  removeItem: (productId) => {
    const newItems = get().items.filter((i) => i.product.id !== productId);
    set({ items: newItems, total: computeTotal(newItems), itemCount: computeCount(newItems) });
  },

  updateQuantity: (productId, quantity) => {
    if (quantity <= 0) {
      get().removeItem(productId);
      return;
    }
    const newItems = get().items.map((i) =>
      i.product.id === productId ? { ...i, quantity } : i,
    );
    set({ items: newItems, total: computeTotal(newItems), itemCount: computeCount(newItems) });
  },

  updateUnitPrice: (productId, price) => {
    const newItems = get().items.map((i) =>
      i.product.id === productId ? { ...i, unitPrice: price } : i,
    );
    set({ items: newItems, total: computeTotal(newItems) });
  },

  setClient: (clientId, clientName) => set({ clientId, clientName }),
  setPaymentMethod: (method) => set({ paymentMethod: method }),
  setNotes: (notes) => set({ notes }),
  setSelectedShop: (shop) => set({ selectedShop: shop }),
  setLastSale: (sale) => set({ lastSale: sale }),

  clear: () =>
    set({
      items: [],
      clientId: null,
      clientName: null,
      paymentMethod: 'CASH',
      notes: '',
      total: 0,
      itemCount: 0,
    }),

  resetSession: () =>
    set({
      items: [],
      clientId: null,
      clientName: null,
      paymentMethod: 'CASH',
      notes: '',
      selectedShop: null,
      lastSale: null,
      total: 0,
      itemCount: 0,
    }),
}));

