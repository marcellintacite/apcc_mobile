import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { createRequestKey } from '@/lib/pos/ids';
import { isLocalId, createLocalId } from '@/lib/offline/ids';
import type {
  AddCashMovementInput,
  CloseCashSessionInput,
  CreateCustomerInput,
  CreatePosSaleInput,
  CreatePurchaseRequestInput,
  CustomerPayment,
  DepotCustomer,
  OpenCashSessionInput,
  PosSale,
  PurchaseRequest,
  RecordPaymentInput,
} from '@/lib/pos/types';

export interface OfflineOperationBase {
  id: string;
  idempotencyKey: string;
  createdAt: string;
  attempts: number;
  status: 'pending' | 'failed';
  error?: string;
  summary?: string;
}

export type OfflineOperationInput =
  | { kind: 'openCashSession'; input: OpenCashSessionInput; localSessionId: string }
  | { kind: 'closeCashSession'; sessionId: string; input: CloseCashSessionInput }
  | {
      kind: 'addCashMovement';
      sessionId: string;
      input: AddCashMovementInput;
      localMovementId: string;
    }
  | { kind: 'createSale'; input: CreatePosSaleInput; localSaleId: string }
  | { kind: 'createCustomer'; input: CreateCustomerInput; localCustomerId: string }
  | {
      kind: 'recordCustomerPayment';
      customerId: string;
      input: RecordPaymentInput;
      localPaymentId: string;
    }
  | { kind: 'createPurchaseRequest'; input: CreatePurchaseRequestInput; localRequestId: string }
  | { kind: 'cancelPurchaseRequest'; requestId: string };

export type OfflineOperation = OfflineOperationInput & OfflineOperationBase;

export interface LocalPayment extends CustomerPayment {
  customerId: string;
}

interface OfflineData {
  operations: OfflineOperation[];
  idMap: Record<string, string>;
  localSales: PosSale[];
  resolvedSales: Record<string, PosSale>;
  localCustomers: DepotCustomer[];
  localPayments: LocalPayment[];
  localRequests: PurchaseRequest[];
  lastSyncAt: string | null;
}

interface OfflineState extends OfflineData {
  isSyncing: boolean;
  lastSyncError: string | null;

  enqueue: (
    operation: OfflineOperationInput,
    options?: { idempotencyKey?: string; summary?: string },
  ) => OfflineOperation;
  updateOperation: (
    id: string,
    patch: Partial<Pick<OfflineOperationBase, 'status' | 'error' | 'attempts'>>,
  ) => void;
  removeOperation: (id: string) => void;
  addIdMapping: (localId: string, serverId: string) => void;
  addLocalSale: (sale: PosSale) => void;
  resolveLocalSale: (localSaleId: string, sale: PosSale) => void;
  removeLocalSale: (localSaleId: string) => void;
  addLocalCustomer: (customer: DepotCustomer) => void;
  removeLocalCustomer: (localCustomerId: string) => void;
  addLocalPayment: (payment: LocalPayment) => void;
  removeLocalPayment: (localPaymentId: string) => void;
  addLocalRequest: (request: PurchaseRequest) => void;
  removeLocalRequest: (localRequestId: string) => void;
  setSyncing: (isSyncing: boolean) => void;
  setLastSync: (lastSyncAt: string | null, lastSyncError?: string | null) => void;
  setLastSyncError: (error: string | null) => void;
  reset: () => void;
}

const EMPTY_DATA: OfflineData = {
  operations: [],
  idMap: {},
  localSales: [],
  resolvedSales: {},
  localCustomers: [],
  localPayments: [],
  localRequests: [],
  lastSyncAt: null,
};

export const useOfflineStore = create<OfflineState>()(
  persist(
    (set) => ({
      ...EMPTY_DATA,
      isSyncing: false,
      lastSyncError: null,

      enqueue: (operation, options) => {
        const created: OfflineOperation = {
          ...operation,
          id: createLocalId('op'),
          idempotencyKey: options?.idempotencyKey ?? createRequestKey(),
          createdAt: new Date().toISOString(),
          attempts: 0,
          status: 'pending',
          ...(options?.summary ? { summary: options.summary } : {}),
        };
        set((state) => ({ operations: [...state.operations, created] }));
        return created;
      },

      updateOperation: (id, patch) =>
        set((state) => ({
          operations: state.operations.map((operation) =>
            operation.id === id ? { ...operation, ...patch } : operation,
          ),
        })),

      removeOperation: (id) =>
        set((state) => ({
          operations: state.operations.filter((operation) => operation.id !== id),
        })),

      addIdMapping: (localId, serverId) =>
        set((state) => {
          const idMap = { ...state.idMap, [localId]: serverId };
          const localSales = state.localSales.map((sale) => {
            const nextCashSessionId =
              sale.cashSessionId === localId ? serverId : sale.cashSessionId;
            const nextCustomer =
              sale.customer && sale.customer.id === localId
                ? { ...sale.customer, id: serverId }
                : sale.customer;
            if (nextCashSessionId === sale.cashSessionId && nextCustomer === sale.customer) {
              return sale;
            }
            return { ...sale, cashSessionId: nextCashSessionId, customer: nextCustomer };
          });
          const localPayments = state.localPayments.map((payment) =>
            payment.customerId === localId ? { ...payment, customerId: serverId } : payment,
          );
          return { idMap, localSales, localPayments };
        }),

      addLocalSale: (sale) =>
        set((state) => ({ localSales: [...state.localSales, sale] })),

      resolveLocalSale: (localSaleId, sale) =>
        set((state) => {
          const resolvedSales = { ...state.resolvedSales, [localSaleId]: sale };
          return {
            resolvedSales,
            localSales: state.localSales.filter((item) => item.id !== localSaleId),
          };
        }),

      removeLocalSale: (localSaleId) =>
        set((state) => ({
          localSales: state.localSales.filter((sale) => sale.id !== localSaleId),
        })),

      addLocalCustomer: (customer) =>
        set((state) => ({ localCustomers: [...state.localCustomers, customer] })),

      removeLocalCustomer: (localCustomerId) =>
        set((state) => ({
          localCustomers: state.localCustomers.filter(
            (customer) => customer.id !== localCustomerId,
          ),
        })),

      addLocalPayment: (payment) =>
        set((state) => ({
          localPayments: [
            ...state.localPayments.filter((item) => item.id !== payment.id),
            payment,
          ],
        })),

      removeLocalPayment: (localPaymentId) =>
        set((state) => ({
          localPayments: state.localPayments.filter((payment) => payment.id !== localPaymentId),
        })),

      addLocalRequest: (request) =>
        set((state) => ({ localRequests: [...state.localRequests, request] })),

      removeLocalRequest: (localRequestId) =>
        set((state) => ({
          localRequests: state.localRequests.filter((request) => request.id !== localRequestId),
        })),

      setSyncing: (isSyncing) => set({ isSyncing }),

      setLastSync: (lastSyncAt, lastSyncError) =>
        set((state) => ({
          lastSyncAt,
          lastSyncError: lastSyncError === undefined ? state.lastSyncError : lastSyncError,
        })),

      setLastSyncError: (lastSyncError) => set({ lastSyncError }),

      reset: () =>
        set({
          ...EMPTY_DATA,
          isSyncing: false,
          lastSyncError: null,
        }),
    }),
    {
      name: 'apcc-pos-offline',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state): OfflineData => ({
        operations: state.operations,
        idMap: state.idMap,
        localSales: state.localSales,
        resolvedSales: state.resolvedSales,
        localCustomers: state.localCustomers,
        localPayments: state.localPayments,
        localRequests: state.localRequests,
        lastSyncAt: state.lastSyncAt,
      }),
      merge: (persisted, current) => {
        const stored = (persisted ?? {}) as Partial<OfflineData>;
        return {
          ...current,
          ...stored,
          isSyncing: false,
          lastSyncError: null,
        };
      },
    },
  ),
);

export function isUnresolvedLocalId(id: string | null | undefined): boolean {
  if (!isLocalId(id)) return false;
  return !useOfflineStore.getState().idMap[id as string];
}
