import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface OfflineSale {
  id: string; // Temporary local ID
  retailerId: string;
  customerName: string;
  items: Array<{
    productId: string;
    quantity: number;
    unitPrice: number;
  }>;
  paymentMethod: string;
  notes?: string;
  createdAt: string;
  status: 'PENDING' | 'SYNCING' | 'FAILED';
  error?: string;
}

interface OfflineState {
  queue: OfflineSale[];
  
  // Actions
  addToQueue: (sale: Omit<OfflineSale, 'id' | 'status' | 'createdAt'>) => string;
  removeFromQueue: (id: string) => void;
  updateSaleStatus: (id: string, status: OfflineSale['status'], error?: string) => void;
  clearQueue: () => void;
}

export const useOfflineStore = create<OfflineState>()(
  persist(
    (set) => ({
      queue: [],

      addToQueue: (saleData) => {
        const id = `OFFLINE-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
        const newSale: OfflineSale = {
          ...saleData,
          id,
          status: 'PENDING',
          createdAt: new Date().toISOString(),
        };
        
        set((state) => ({
          queue: [...state.queue, newSale],
        }));
        
        return id;
      },

      removeFromQueue: (id) =>
        set((state) => ({
          queue: state.queue.filter((s) => s.id !== id),
        })),

      updateSaleStatus: (id, status, error) =>
        set((state) => ({
          queue: state.queue.map((s) =>
            s.id === id ? { ...s, status, error } : s
          ),
        })),

      clearQueue: () => set({ queue: [] }),
    }),
    {
      name: 'apcc-offline-queue',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
