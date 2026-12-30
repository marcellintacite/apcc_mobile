import { useQuery } from '@tanstack/react-query';

import { isLocalId } from '@/lib/offline/ids';
import { useOfflineStore } from '@/lib/offline/store';
import { fromCents, toCents } from '@/lib/pos/money';
import { POS_ERROR_CODES, PosError } from '@/lib/pos/errors';
import { queryKeys } from '@/lib/pos/query-keys';
import type {
  CustomerPayment,
  DepotCustomer,
  DepotCustomerDetail,
  Paginated,
  PosSale,
  PurchaseRequest,
  SalesFilter,
} from '@/lib/pos/types';
import { toBusinessDate } from '@/lib/pos/format';
import { posService } from '@/services/pos.service';

function mergePaginated<T extends { id: string }>(
  server: Paginated<T> | undefined,
  extras: T[],
): Paginated<T> {
  const serverItems = server?.items ?? [];
  const seen = new Set(serverItems.map((item) => item.id));
  const uniqueExtras = extras.filter((item) => !seen.has(item.id));
  const items = [...uniqueExtras, ...serverItems];
  const base = server?.pagination;
  const pageSize = base && base.pageSize > 0 ? base.pageSize : Math.max(items.length, 1);
  const totalItems = (base?.totalItems ?? serverItems.length) + uniqueExtras.length;
  const totalPages =
    totalItems === 0
      ? 0
      : Math.max(base?.totalPages ?? 0, Math.ceil(totalItems / pageSize));
  return {
    items,
    pagination: {
      page: base?.page ?? 1,
      pageSize,
      totalItems,
      totalPages,
    },
  };
}

export function usePosContext() {
  return useQuery({
    queryKey: queryKeys.context,
    queryFn: () => posService.getContext(),
  });
}

export function useStock(search = '', inStockOnly = false) {
  return useQuery({
    queryKey: queryKeys.stock(search, inStockOnly),
    queryFn: () => posService.getStock({ search, inStockOnly }),
    placeholderData: (previous) => previous,
  });
}

export function useCurrentCashSession() {
  return useQuery({
    queryKey: queryKeys.cashCurrent,
    queryFn: () => posService.getCurrentCashSession(),
  });
}

export function useCashSessionDetail(id?: string) {
  const idMap = useOfflineStore((state) => state.idMap);
  const mappedId = id ? (idMap[id] ?? id) : undefined;
  const unresolvedLocal = Boolean(id && isLocalId(id) && !idMap[id as string]);
  return useQuery({
    queryKey: queryKeys.cashSession(mappedId),
    queryFn: () => posService.getCashSessionDetail(mappedId as string),
    enabled: Boolean(mappedId) && !unresolvedLocal,
  });
}

export function useCustomers(search = '') {
  const localCustomers = useOfflineStore((state) => state.localCustomers);
  const localSales = useOfflineStore((state) => state.localSales);
  const localPayments = useOfflineStore((state) => state.localPayments);

  const query = useQuery({
    queryKey: queryKeys.customers(search),
    queryFn: () => posService.listCustomers({ search }),
    placeholderData: (previous) => previous,
  });

  const localDeltaCents = (customerId: string): number => {
    const creditCents = localSales
      .filter((sale) => sale.paymentMethod === 'CREDIT' && sale.customer?.id === customerId)
      .reduce((sum, sale) => sum + toCents(sale.remainingBalance), 0);
    const paymentCents = localPayments
      .filter((payment) => payment.customerId === customerId)
      .reduce((sum, payment) => sum + toCents(payment.amount), 0);
    return creditCents - paymentCents;
  };

  const searchTerm = search.trim().toLowerCase();
  const localItems: DepotCustomer[] = [...localCustomers]
    .reverse()
    .filter((customer) => {
      if (!searchTerm) return true;
      return (
        customer.name.toLowerCase().includes(searchTerm) ||
        (customer.phone ?? '').toLowerCase().includes(searchTerm)
      );
    })
    .map((customer) => ({
      ...customer,
      outstandingBalance: fromCents(Math.max(0, localDeltaCents(customer.id))),
    }));

  const serverData = query.data;
  if (!serverData && localItems.length === 0) return query;

  const adjustedServerItems = (serverData?.items ?? []).map((customer) => {
    const delta = localDeltaCents(customer.id);
    if (delta === 0) return customer;
    return {
      ...customer,
      outstandingBalance: fromCents(Math.max(0, toCents(customer.outstandingBalance) + delta)),
    };
  });

  const merged = mergePaginated(
    serverData
      ? { items: adjustedServerItems, pagination: serverData.pagination }
      : undefined,
    localItems,
  );

  return {
    ...query,
    data: merged,
    isLoading: false,
    isPending: false,
    isError: false,
    error: null,
  };
}

export function useCustomer(id?: string) {
  const idMap = useOfflineStore((state) => state.idMap);
  const localCustomers = useOfflineStore((state) => state.localCustomers);
  const localSales = useOfflineStore((state) => state.localSales);
  const localPayments = useOfflineStore((state) => state.localPayments);

  const mappedId = id ? (idMap[id] ?? id) : undefined;
  const unresolvedLocal = Boolean(id && isLocalId(id) && !idMap[id as string]);

  const query = useQuery({
    queryKey: queryKeys.customer(mappedId),
    queryFn: () => posService.getCustomer(mappedId as string),
    enabled: Boolean(mappedId) && !unresolvedLocal,
  });

  const serverDetail = query.data;
  const localCustomer = id
    ? localCustomers.find((customer) => customer.id === id)
    : undefined;
  const base = serverDetail ?? (localCustomer ? { ...localCustomer, creditSales: [], payments: [] } : null);

  if (!base) {
    if (unresolvedLocal) {
      return {
        ...query,
        data: undefined,
        isLoading: false,
        isPending: false,
        isError: true,
        error: new PosError(POS_ERROR_CODES.customerNotFound, 'Client introuvable.', 404),
      };
    }
    return query;
  }

  const localCreditSales = localSales.filter((sale) => {
    if (sale.paymentMethod !== 'CREDIT' || !sale.customer) return false;
    return (
      (id !== undefined && sale.customer.id === id) ||
      (mappedId !== undefined && sale.customer.id === mappedId)
    );
  });
  const localPaymentsForCustomer = localPayments.filter(
    (payment) =>
      (id !== undefined && payment.customerId === id) ||
      (mappedId !== undefined && payment.customerId === mappedId),
  );

  const combinedSales: PosSale[] = [
    ...(serverDetail?.creditSales ?? []),
    ...localCreditSales,
  ]
    .filter((sale, index, array) => array.findIndex((item) => item.id === sale.id) === index)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((sale) => ({ ...sale }));

  const sortedLocalPayments = [...localPaymentsForCustomer].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );
  for (const payment of sortedLocalPayments) {
    let budget = toCents(payment.amount);
    if (budget <= 0) continue;

    const applyToSale = (sale: PosSale, amount: number) => {
      if (amount <= 0) return 0;
      const remaining = toCents(sale.remainingBalance);
      const applied = Math.min(remaining, amount);
      if (applied <= 0) return 0;
      const nextPaid = toCents(sale.paidAmount) + applied;
      const nextRemaining = remaining - applied;
      sale.paidAmount = fromCents(nextPaid);
      sale.remainingBalance = fromCents(nextRemaining);
      sale.paymentStatus = nextRemaining === 0 ? 'PAID' : nextPaid > 0 ? 'PARTIAL' : 'UNPAID';
      return applied;
    };

    if (payment.saleId) {
      const target = combinedSales.find((sale) => sale.id === payment.saleId);
      if (target) {
        budget -= applyToSale(target, budget);
      }
    }
    if (budget > 0) {
      for (const sale of combinedSales) {
        if (budget <= 0) break;
        budget -= applyToSale(sale, budget);
      }
    }
  }

  const combinedPayments: CustomerPayment[] = [
    ...localPaymentsForCustomer.map((payment) => ({
      id: payment.id,
      amount: payment.amount,
      method: payment.method,
      reference: payment.reference ?? null,
      notes: payment.notes ?? null,
      createdAt: payment.createdAt,
      saleId: payment.saleId ?? null,
    })),
    ...(serverDetail?.payments ?? []),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const localCreditCents = localCreditSales.reduce(
    (sum, sale) => sum + toCents(sale.remainingBalance),
    0,
  );
  const localPaymentCents = localPaymentsForCustomer.reduce(
    (sum, payment) => sum + toCents(payment.amount),
    0,
  );
  const outstandingBalance = fromCents(
    Math.max(0, toCents(base.outstandingBalance) + localCreditCents - localPaymentCents),
  );

  const detail: DepotCustomerDetail = {
    ...base,
    creditSales: combinedSales,
    payments: combinedPayments,
    outstandingBalance,
  };

  return {
    ...query,
    data: detail,
    isLoading: false,
    isPending: false,
    isError: false,
    error: null,
  };
}

export function useSales(filter: SalesFilter = 'ALL', date?: string) {
  const localSales = useOfflineStore((state) => state.localSales);

  const query = useQuery({
    queryKey: queryKeys.sales(filter, date),
    queryFn: () => posService.listSales({ filter, date }),
    placeholderData: (previous) => previous,
  });

  const localItems = localSales
    .filter((sale) => {
      if (filter === 'PAID' && sale.paymentStatus !== 'PAID') return false;
      if (filter === 'CREDIT' && sale.paymentMethod !== 'CREDIT') return false;
      if (date && toBusinessDate(new Date(sale.createdAt)) !== date) return false;
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  if (!query.data && localItems.length === 0) return query;

  const merged = mergePaginated(query.data, localItems);
  return {
    ...query,
    data: merged,
    isLoading: false,
    isPending: false,
    isError: false,
    error: null,
  };
}

export function useSale(id?: string) {
  const idMap = useOfflineStore((state) => state.idMap);
  const localSales = useOfflineStore((state) => state.localSales);
  const resolvedSales = useOfflineStore((state) => state.resolvedSales);

  const mappedId = id ? (idMap[id] ?? id) : undefined;
  const unresolvedLocal = Boolean(id && isLocalId(id) && !idMap[id as string]);

  const query = useQuery({
    queryKey: queryKeys.sale(mappedId),
    queryFn: () => posService.getSale(mappedId as string),
    enabled: Boolean(mappedId) && !unresolvedLocal,
  });

  const localSale = id
    ? (localSales.find((sale) => sale.id === id) ?? resolvedSales[id])
    : undefined;
  const sale = query.data ?? localSale;

  if (sale) {
    return {
      ...query,
      data: sale,
      isLoading: false,
      isPending: false,
      isError: false,
      error: null,
    };
  }

  if (unresolvedLocal) {
    return {
      ...query,
      data: undefined,
      isLoading: false,
      isPending: false,
      isError: true,
      error: new PosError(POS_ERROR_CODES.saleNotFound, 'Vente introuvable.', 404),
    };
  }

  return query;
}

export function usePurchaseRequests(status?: string) {
  const localRequests = useOfflineStore((state) => state.localRequests);

  const query = useQuery({
    queryKey: queryKeys.requests(status),
    queryFn: () => posService.listPurchaseRequests({ status: status as never }),
    placeholderData: (previous) => previous,
  });

  const localItems: PurchaseRequest[] = [...localRequests]
    .filter((request) => !status || request.status === status)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((request) => ({ ...request, status: request.status as PurchaseRequest['status'] }));

  if (!query.data && localItems.length === 0) return query;

  const merged = mergePaginated(query.data, localItems);
  return {
    ...query,
    data: merged,
    isLoading: false,
    isPending: false,
    isError: false,
    error: null,
  };
}

export function usePurchases(status?: string) {
  return useQuery({
    queryKey: queryKeys.purchases(status),
    queryFn: () => posService.listPurchases({ status: status as never }),
    placeholderData: (previous) => previous,
  });
}

export function usePurchase(id?: string) {
  return useQuery({
    queryKey: queryKeys.purchase(id),
    queryFn: () => posService.getPurchase(id as string),
    enabled: Boolean(id),
  });
}
