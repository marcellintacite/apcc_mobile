import { isLocalId } from '@/lib/offline/ids';
import { getIsOnline } from '@/lib/offline/connectivity';
import { useOfflineStore, type OfflineOperation } from '@/lib/offline/store';
import { PosError, getErrorMessage, isPosError } from '@/lib/pos/errors';
import { queryKeys } from '@/lib/pos/query-keys';
import type { DepotCustomerDetail } from '@/lib/pos/types';
import { queryClient } from '@/lib/query-client';
import { posService } from '@/services/pos.service';
import { useAuthStore } from '@/store/auth-store';
import { useCartStore } from '@/store/cart-store';

function resolveServerId(id: string): string {
  const mapped = useOfflineStore.getState().idMap[id];
  if (mapped) return mapped;
  if (isLocalId(id)) {
    throw new PosError(
      'LOCAL_DEPENDENCY_MISSING',
      'Cette opération dépend d’un élément qui n’a pas été synchronisé.',
      409,
    );
  }
  return id;
}

function isRetryable(error: unknown): boolean {
  if (!isPosError(error)) return false;
  return error.status === 0 || error.status >= 500 || error.code === 'NETWORK_ERROR';
}

async function executeOperation(operation: OfflineOperation): Promise<void> {
  switch (operation.kind) {
    case 'openCashSession': {
      const session = await posService.openCashSession(operation.input, {
        idempotencyKey: operation.idempotencyKey,
      });
      useOfflineStore.getState().addIdMapping(operation.localSessionId, session.id);
      return;
    }
    case 'closeCashSession': {
      const sessionId = resolveServerId(operation.sessionId);
      await posService.closeCashSession(sessionId, operation.input, {
        idempotencyKey: operation.idempotencyKey,
      });
      return;
    }
    case 'addCashMovement': {
      const sessionId = resolveServerId(operation.sessionId);
      await posService.addCashMovement(sessionId, operation.input, {
        idempotencyKey: operation.idempotencyKey,
      });
      return;
    }
    case 'createSale': {
      const resolvedCustomerId = operation.input.customerId
        ? resolveServerId(operation.input.customerId)
        : undefined;
      const sale = await posService.createSale(
        resolvedCustomerId
          ? { ...operation.input, customerId: resolvedCustomerId }
          : operation.input,
        { idempotencyKey: operation.idempotencyKey },
      );
      const store = useOfflineStore.getState();
      store.addIdMapping(operation.localSaleId, sale.id);
      store.resolveLocalSale(operation.localSaleId, sale);
      queryClient.setQueryData(queryKeys.sale(sale.id), sale);
      if (useCartStore.getState().lastSale?.id === operation.localSaleId) {
        useCartStore.getState().setLastSale(sale);
      }
      return;
    }
    case 'createCustomer': {
      const customer = await posService.createCustomer(operation.input);
      const store = useOfflineStore.getState();
      store.addIdMapping(operation.localCustomerId, customer.id);
      store.removeLocalCustomer(operation.localCustomerId);
      queryClient.setQueryData<DepotCustomerDetail>(queryKeys.customer(customer.id), {
        ...customer,
        creditSales: [],
        payments: [],
      });
      const cart = useCartStore.getState();
      if (cart.customerId === operation.localCustomerId) {
        cart.setCustomer(customer.id, customer.name);
      }
      return;
    }
    case 'recordCustomerPayment': {
      const customerId = resolveServerId(operation.customerId);
      const saleId = operation.input.saleId
        ? resolveServerId(operation.input.saleId)
        : undefined;
      await posService.recordCustomerPayment(
        customerId,
        saleId ? { ...operation.input, saleId } : operation.input,
        { idempotencyKey: operation.idempotencyKey },
      );
      useOfflineStore.getState().removeLocalPayment(operation.localPaymentId);
      return;
    }
    case 'createPurchaseRequest': {
      const request = await posService.createPurchaseRequest(operation.input, {
        idempotencyKey: operation.idempotencyKey,
      });
      const store = useOfflineStore.getState();
      store.addIdMapping(operation.localRequestId, request.id);
      store.removeLocalRequest(operation.localRequestId);
      return;
    }
    case 'cancelPurchaseRequest': {
      const requestId = resolveServerId(operation.requestId);
      await posService.cancelPurchaseRequest(requestId);
      return;
    }
  }
}

function revertFailedOperation(operation: OfflineOperation): void {
  const store = useOfflineStore.getState();
  switch (operation.kind) {
    case 'createSale': {
      store.removeLocalSale(operation.localSaleId);
      const cart = useCartStore.getState();
      if (cart.lastSale?.id === operation.localSaleId) cart.setLastSale(null);
      break;
    }
    case 'createCustomer':
      store.removeLocalCustomer(operation.localCustomerId);
      break;
    case 'recordCustomerPayment':
      store.removeLocalPayment(operation.localPaymentId);
      break;
    case 'createPurchaseRequest':
      store.removeLocalRequest(operation.localRequestId);
      break;
    default:
      break;
  }
}

let activeSync: Promise<void> | null = null;

export async function syncOfflineQueue(): Promise<void> {
  if (activeSync) return activeSync;
  const initial = useOfflineStore.getState();
  if (!getIsOnline() || initial.isSyncing || !useAuthStore.getState().isLoggedIn) return;
  if (!initial.operations.some((operation) => operation.status === 'pending')) return;
  if (initial.operations.some((operation) => operation.status === 'failed')) return;

  activeSync = runSync();
  try {
    await activeSync;
  } finally {
    activeSync = null;
  }
}

async function runSync(): Promise<void> {
  useOfflineStore.getState().setSyncing(true);
  useOfflineStore.getState().setLastSyncError(null);
  let processedAny = false;
  let terminalFailure = false;
  let interrupted = false;

  try {
    while (true) {
      if (!getIsOnline() || !useAuthStore.getState().isLoggedIn) {
        interrupted = true;
        break;
      }
      const operation = useOfflineStore
        .getState()
        .operations.find((item) => item.status === 'pending');
      if (!operation) break;

      try {
        await executeOperation(operation);
        useOfflineStore.getState().removeOperation(operation.id);
        processedAny = true;
      } catch (error) {
        const message = getErrorMessage(error, 'Synchronisation impossible.');
        if (isRetryable(error)) {
          useOfflineStore.getState().updateOperation(operation.id, {
            attempts: operation.attempts + 1,
            error: message,
          });
          useOfflineStore
            .getState()
            .setLastSyncError(
              'Connexion interrompue. La synchronisation reprendra automatiquement.',
            );
          interrupted = true;
          break;
        }
        useOfflineStore.getState().updateOperation(operation.id, {
          attempts: operation.attempts + 1,
          status: 'failed',
          error: message,
        });
        revertFailedOperation(operation);
        useOfflineStore.getState().setLastSyncError(message);
        terminalFailure = true;
        processedAny = true;
        break;
      }
    }
  } finally {
    const store = useOfflineStore.getState();
    store.setSyncing(false);
    if (processedAny) {
      const hadIssue = terminalFailure || interrupted;
      store.setLastSync(
        hadIssue ? store.lastSyncAt : new Date().toISOString(),
        hadIssue ? store.lastSyncError : null,
      );
      await queryClient.invalidateQueries({ queryKey: ['pos'] });
    }
  }
}

export async function retryFailedOperation(id: string): Promise<void> {
  const operation = useOfflineStore.getState().operations.find((item) => item.id === id);
  if (!operation) return;
  useOfflineStore.getState().updateOperation(id, {
    status: 'pending',
    attempts: 0,
    error: undefined,
  });
  await syncOfflineQueue();
}

export async function discardFailedOperation(id: string): Promise<void> {
  const operation = useOfflineStore.getState().operations.find((item) => item.id === id);
  if (!operation) return;
  revertFailedOperation(operation);
  useOfflineStore.getState().removeOperation(id);
  if (!getIsOnline()) return;
  const remaining = useOfflineStore.getState().operations;
  if (!remaining.some((item) => item.status === 'failed')) {
    useOfflineStore.getState().setLastSyncError(null);
  }
  await queryClient.invalidateQueries({ queryKey: ['pos'] });
  if (useOfflineStore.getState().operations.some((item) => item.status === 'pending')) {
    void syncOfflineQueue();
  }
}

export function operationTitle(operation: OfflineOperation): string {
  switch (operation.kind) {
    case 'openCashSession':
      return 'Ouverture de journée';
    case 'closeCashSession':
      return 'Clôture de journée';
    case 'addCashMovement':
      return 'Mouvement de caisse';
    case 'createSale':
      return 'Vente';
    case 'createCustomer':
      return 'Nouveau client';
    case 'recordCustomerPayment':
      return 'Remboursement client';
    case 'createPurchaseRequest':
      return 'Demande de stock';
    case 'cancelPurchaseRequest':
      return 'Annulation de demande';
  }
}
