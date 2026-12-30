import { create } from 'zustand';
import type { PosSale, PosStockItem, SalePaymentMethod } from '@/lib/pos/types';
import { fromCents, parseQuantity, toCents, toDecimalString } from '@/lib/pos/money';

export interface CartLine {
  productId: string;
  sku: string;
  name: string;
  unit: string;
  unitPrice: string;
  listPrice: string;
  quantity: number;
  stockQuantity: number;
}

interface CartState {
  lines: CartLine[];
  customerId: string | null;
  customerName: string | null;
  paymentMethod: SalePaymentMethod;
  initialPayment: string;
  notes: string;
  lastSale: PosSale | null;

  addItem: (product: PosStockItem, quantity?: number) => void;
  setQuantity: (productId: string, quantity: number) => void;
  setUnitPrice: (productId: string, unitPrice: string) => void;
  increment: (productId: string) => void;
  decrement: (productId: string) => void;
  removeItem: (productId: string) => void;
  setCustomer: (customerId: string, customerName: string) => void;
  clearCustomer: () => void;
  setPaymentMethod: (method: SalePaymentMethod) => void;
  setInitialPayment: (value: string) => void;
  setNotes: (notes: string) => void;
  setLastSale: (sale: PosSale | null) => void;
  clear: () => void;
  resetSession: () => void;
}

export function selectCartCount(state: CartState): number {
  return state.lines.reduce((sum, line) => sum + line.quantity, 0);
}

export function selectCartTotal(state: CartState): string {
  return fromCents(
    state.lines.reduce((sum, line) => sum + toCents(line.unitPrice) * line.quantity, 0),
  );
}

const EMPTY_CART = {
  lines: [] as CartLine[],
  customerId: null,
  customerName: null,
  paymentMethod: 'CASH' as SalePaymentMethod,
  initialPayment: '',
  notes: '',
};

function clampToStock(quantity: number, stockQuantity: number): number {
  return Math.max(0, Math.min(Math.round(quantity), stockQuantity));
}

export const useCartStore = create<CartState>((set, get) => ({
  ...EMPTY_CART,
  lastSale: null,

  addItem: (product, quantity = 1) => {
    const stockQuantity = parseQuantity(product.quantity) ?? 0;
    if (stockQuantity <= 0) return;
    const { lines } = get();
    const existing = lines.find((line) => line.productId === product.productId);
    if (existing) {
      const nextQuantity = clampToStock(existing.quantity + quantity, stockQuantity);
      const nextUnitPrice =
        existing.unitPrice === existing.listPrice ? product.price : existing.unitPrice;
      set({
        lines: lines.map((line) =>
          line.productId === product.productId
            ? {
                ...line,
                quantity: nextQuantity,
                stockQuantity,
                listPrice: product.price,
                unitPrice: nextUnitPrice,
              }
            : line,
        ),
      });
      return;
    }
    const nextQuantity = clampToStock(quantity, stockQuantity);
    if (nextQuantity <= 0) return;
    set({
      lines: [
        ...lines,
        {
          productId: product.productId,
          sku: product.sku,
          name: product.name,
          unit: product.unit,
          unitPrice: product.price,
          listPrice: product.price,
          quantity: nextQuantity,
          stockQuantity,
        },
      ],
    });
  },

  setQuantity: (productId, quantity) => {
    const line = get().lines.find((l) => l.productId === productId);
    if (!line) return;
    if (quantity <= 0) {
      get().removeItem(productId);
      return;
    }
    const nextQuantity = clampToStock(quantity, line.stockQuantity);
    set({
      lines: get().lines.map((l) =>
        l.productId === productId ? { ...l, quantity: nextQuantity } : l,
      ),
    });
  },

  setUnitPrice: (productId, unitPrice) => {
    const normalized = toDecimalString(unitPrice);
    if (!normalized || toCents(normalized) <= 0) return;
    set({
      lines: get().lines.map((line) =>
        line.productId === productId ? { ...line, unitPrice: normalized } : line,
      ),
    });
  },

  increment: (productId) => {
    const line = get().lines.find((l) => l.productId === productId);
    if (!line) return;
    get().setQuantity(productId, line.quantity + 1);
  },

  decrement: (productId) => {
    const line = get().lines.find((l) => l.productId === productId);
    if (!line) return;
    get().setQuantity(productId, line.quantity - 1);
  },

  removeItem: (productId) => {
    set({ lines: get().lines.filter((line) => line.productId !== productId) });
  },

  setCustomer: (customerId, customerName) => set({ customerId, customerName }),
  clearCustomer: () => set({ customerId: null, customerName: null }),
  setPaymentMethod: (paymentMethod) =>
    set(paymentMethod === 'CASH' ? { paymentMethod, initialPayment: '' } : { paymentMethod }),
  setInitialPayment: (initialPayment) => set({ initialPayment }),
  setNotes: (notes) => set({ notes }),
  setLastSale: (lastSale) => set({ lastSale }),

  clear: () => set({ ...EMPTY_CART }),

  resetSession: () =>
    set({
      ...EMPTY_CART,
      lastSale: null,
    }),
}));
