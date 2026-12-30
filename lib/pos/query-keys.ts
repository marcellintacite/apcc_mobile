import type { SalesFilter } from '@/lib/pos/types';

export const queryKeys = {
  context: ['pos', 'context'] as const,
  stock: (search?: string, inStockOnly?: boolean) =>
    ['pos', 'stock', { search: search ?? '', inStockOnly: Boolean(inStockOnly) }] as const,
  cashCurrent: ['pos', 'cash', 'current'] as const,
  cashSession: (id?: string) => ['pos', 'cash', 'session', id ?? ''] as const,
  customers: (search?: string) => ['pos', 'customers', search ?? ''] as const,
  customer: (id?: string) => ['pos', 'customers', 'detail', id ?? ''] as const,
  sales: (filter: SalesFilter, date?: string) => ['pos', 'sales', filter, date ?? ''] as const,
  sale: (id?: string) => ['pos', 'sales', 'detail', id ?? ''] as const,
  requests: (status?: string) => ['pos', 'requests', status ?? 'all'] as const,
  request: (id?: string) => ['pos', 'requests', 'detail', id ?? ''] as const,
  purchases: (status?: string) => ['pos', 'purchases', status ?? 'all'] as const,
  purchase: (id?: string) => ['pos', 'purchases', 'detail', id ?? ''] as const,

  // Prefixes for invalidation
  allStock: ['pos', 'stock'] as const,
  allCustomers: ['pos', 'customers'] as const,
  allSales: ['pos', 'sales'] as const,
  allRequests: ['pos', 'requests'] as const,
  allPurchases: ['pos', 'purchases'] as const,
  allCash: ['pos', 'cash'] as const,
};
