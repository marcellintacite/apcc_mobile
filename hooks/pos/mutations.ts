import { useMutation, useQueryClient, type QueryClient, type QueryKey } from '@tanstack/react-query';

import { getIsOnline } from '@/lib/offline/connectivity';
import { isUnresolvedLocalId, useOfflineStore } from '@/lib/offline/store';
import {
  addCashMovementLocally,
  cancelPurchaseRequestLocally,
  closeCashSessionLocally,
  createCustomerLocally,
  createPurchaseRequestLocally,
  createSaleLocally,
  openCashSessionLocally,
  recordCustomerPaymentLocally,
} from '@/lib/offline/optimistic';
import { PosError } from '@/lib/pos/errors';
import { createRequestKey } from '@/lib/pos/ids';
import { queryKeys } from '@/lib/pos/query-keys';
import type {
  AddCashMovementInput,
  CashSessionCurrent,
  CloseCashSessionInput,
  ConfirmReceiptInput,
  CreateCustomerInput,
  CreatePosSaleInput,
  CreatePurchaseRequestInput,
  OpenCashSessionInput,
  PosContext,
  RecordPaymentInput,
} from '@/lib/pos/types';
import { posService } from '@/services/pos.service';

function invalidate(qc: QueryClient, keys: QueryKey[]) {
  for (const queryKey of keys) {
    void qc.invalidateQueries({ queryKey });
  }
}

function isOfflineFallbackError(error: unknown): boolean {
  if (!(error instanceof PosError)) return false;
  return error.status === 0 || error.status >= 500 || error.code === 'NETWORK_ERROR';
}

function serverIdOf(id: string): string {
  return useOfflineStore.getState().idMap[id] ?? id;
}

function getOpenSessionId(qc: QueryClient): string | null {
  const current = qc.getQueryData<CashSessionCurrent>(queryKeys.cashCurrent);
  if (current?.session) return current.session.id;
  const context = qc.getQueryData<PosContext>(queryKeys.context);
  return context?.currentCashSession?.id ?? null;
}

export function useOpenCashSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: OpenCashSessionInput) => {
      const idempotencyKey = createRequestKey();
      if (!getIsOnline()) {
        return openCashSessionLocally(qc, input, idempotencyKey);
      }
      try {
        const session = await posService.openCashSession(input, { idempotencyKey });
        invalidate(qc, [queryKeys.allCash, queryKeys.context]);
        return session;
      } catch (error) {
        if (isOfflineFallbackError(error)) {
          return openCashSessionLocally(qc, input, idempotencyKey);
        }
        throw error;
      }
    },
  });
}

export function useCloseCashSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { id: string; input: CloseCashSessionInput }) => {
      const idempotencyKey = createRequestKey();
      if (!getIsOnline() || isUnresolvedLocalId(vars.id)) {
        return closeCashSessionLocally(qc, vars.id, vars.input, idempotencyKey);
      }
      try {
        const summary = await posService.closeCashSession(serverIdOf(vars.id), vars.input, {
          idempotencyKey,
        });
        invalidate(qc, [queryKeys.allCash, queryKeys.context]);
        return summary;
      } catch (error) {
        if (isOfflineFallbackError(error)) {
          return closeCashSessionLocally(qc, vars.id, vars.input, idempotencyKey);
        }
        throw error;
      }
    },
  });
}

export function useAddCashMovement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { sessionId: string; input: AddCashMovementInput }) => {
      const idempotencyKey = createRequestKey();
      if (!getIsOnline() || isUnresolvedLocalId(vars.sessionId)) {
        return addCashMovementLocally(qc, vars.sessionId, vars.input, idempotencyKey);
      }
      try {
        const movement = await posService.addCashMovement(serverIdOf(vars.sessionId), vars.input, {
          idempotencyKey,
        });
        invalidate(qc, [
          queryKeys.cashSession(vars.sessionId),
          queryKeys.cashCurrent,
          queryKeys.context,
        ]);
        return movement;
      } catch (error) {
        if (isOfflineFallbackError(error)) {
          return addCashMovementLocally(qc, vars.sessionId, vars.input, idempotencyKey);
        }
        throw error;
      }
    },
  });
}

export function useCreateCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateCustomerInput) => {
      if (!getIsOnline()) {
        return createCustomerLocally(qc, input);
      }
      const customer = await posService.createCustomer(input);
      invalidate(qc, [queryKeys.allCustomers]);
      return customer;
    },
  });
}

export function useRecordCustomerPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { customerId: string; input: RecordPaymentInput }) => {
      const idempotencyKey = createRequestKey();
      const openSessionId = getOpenSessionId(qc);
      const localSale =
        Boolean(vars.input.saleId) && isUnresolvedLocalId(vars.input.saleId);
      if (
        !getIsOnline() ||
        isUnresolvedLocalId(vars.customerId) ||
        isUnresolvedLocalId(openSessionId) ||
        localSale
      ) {
        return recordCustomerPaymentLocally(qc, vars.customerId, vars.input, idempotencyKey);
      }
      const resolvedCustomerId = serverIdOf(vars.customerId);
      const resolvedInput = vars.input.saleId
        ? { ...vars.input, saleId: serverIdOf(vars.input.saleId) }
        : vars.input;
      try {
        const result = await posService.recordCustomerPayment(
          resolvedCustomerId,
          resolvedInput,
          { idempotencyKey },
        );
        invalidate(qc, [
          queryKeys.allCustomers,
          queryKeys.customer(resolvedCustomerId),
          queryKeys.allSales,
          queryKeys.allCash,
          queryKeys.context,
        ]);
        return result;
      } catch (error) {
        if (isOfflineFallbackError(error)) {
          return recordCustomerPaymentLocally(qc, vars.customerId, vars.input, idempotencyKey);
        }
        throw error;
      }
    },
  });
}

export function useCreateSale() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreatePosSaleInput) => {
      const idempotencyKey = input.clientRequestId ?? createRequestKey();
      const openSessionId = getOpenSessionId(qc);
      const localCustomer =
        Boolean(input.customerId) && isUnresolvedLocalId(input.customerId);
      if (!getIsOnline() || isUnresolvedLocalId(openSessionId) || localCustomer) {
        return createSaleLocally(qc, input, idempotencyKey);
      }
      const resolvedInput = input.customerId
        ? { ...input, customerId: serverIdOf(input.customerId) }
        : input;
      try {
        const sale = await posService.createSale(resolvedInput, { idempotencyKey });
        invalidate(qc, [
          queryKeys.allStock,
          queryKeys.allSales,
          queryKeys.allCustomers,
          queryKeys.allCash,
          queryKeys.context,
        ]);
        return sale;
      } catch (error) {
        if (isOfflineFallbackError(error)) {
          return createSaleLocally(qc, input, idempotencyKey);
        }
        throw error;
      }
    },
  });
}

export function useCreatePurchaseRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreatePurchaseRequestInput) => {
      const idempotencyKey = createRequestKey();
      if (!getIsOnline()) {
        return createPurchaseRequestLocally(qc, input, idempotencyKey);
      }
      try {
        const request = await posService.createPurchaseRequest(input, { idempotencyKey });
        invalidate(qc, [queryKeys.allRequests, queryKeys.context]);
        return request;
      } catch (error) {
        if (isOfflineFallbackError(error)) {
          return createPurchaseRequestLocally(qc, input, idempotencyKey);
        }
        throw error;
      }
    },
  });
}

export function useCancelPurchaseRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!getIsOnline() || isUnresolvedLocalId(id)) {
        return cancelPurchaseRequestLocally(qc, id);
      }
      const request = await posService.cancelPurchaseRequest(serverIdOf(id));
      invalidate(qc, [queryKeys.allRequests, queryKeys.context]);
      return request;
    },
  });
}

export function useConfirmReceipt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { id: string; input: ConfirmReceiptInput }) => {
      if (!getIsOnline()) {
        throw new PosError(
          'NETWORK_ERROR',
          'Cette opération nécessite une connexion Internet. Reconnectez-vous puis réessayez.',
          0,
        );
      }
      const result = await posService.confirmReceipt(vars.id, vars.input, {
        idempotencyKey: createRequestKey(),
      });
      invalidate(qc, [
        queryKeys.allPurchases,
        queryKeys.allStock,
        queryKeys.allRequests,
        queryKeys.context,
      ]);
      return result;
    },
  });
}
