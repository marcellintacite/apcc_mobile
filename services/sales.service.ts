import { apiFetch } from '@/lib/api-client';
import type { Sale, Pagination, CreateSalePayload, CreateRetailerSalePayload } from '@/lib/types';

interface SalesResponse {
  success: boolean;
  data: { sales: Sale[]; pagination: Pagination };
}

interface SaleResponse {
  success: boolean;
  data: { sale: Sale };
}

export const salesService = {
  list: (params?: {
    page?: number;
    limit?: number;
    status?: string;
    paymentStatus?: string;
    startDate?: string;
    endDate?: string;
    clientId?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.status) qs.set('status', params.status);
    if (params?.paymentStatus) qs.set('paymentStatus', params.paymentStatus);
    if (params?.startDate) qs.set('startDate', params.startDate);
    if (params?.endDate) qs.set('endDate', params.endDate);
    if (params?.clientId) qs.set('clientId', params.clientId);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<SalesResponse>(`/sales${query}`);
  },

  getById: (id: string) => apiFetch<SaleResponse>(`/sales/${id}`),

  getRetailerSaleById: (id: string) =>
    apiFetch<{ success: boolean; data: { retailerSale: any } }>(`/retailers/sales/${id}`),

  create: (payload: CreateSalePayload) =>
    apiFetch<{
      success: boolean;
      message: string;
      data: { sale: Sale; delivery: unknown | null; isRetailer: boolean };
    }>('/sales', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createRetailerSale: (payload: CreateRetailerSalePayload) =>
    apiFetch<{
      success: boolean;
      message: string;
      data: { retailerSale: any };
    }>('/retailers/sales', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listRetailerSales: (params: { retailerId: string; page?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    qs.set('retailerId', params.retailerId);
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    return apiFetch<{
      success: boolean;
      data: {
        sales: any[];
        pagination: { total: number; pages: number; page: number; limit: number };
      };
    }>(`/retailers/sales?${qs.toString()}`);
  },

  cancel: (id: string, reason: string) =>
    apiFetch<SaleResponse>(`/sales/${id}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    }),

  approve: (id: string) =>
    apiFetch<SaleResponse>(`/sales/${id}/approve`, { method: 'PATCH' }),

  recordPayment: (
    id: string,
    data: { amount: number; paymentMethod: string; reference?: string; notes?: string },
  ) =>
    apiFetch<{ success: boolean; data: { payment: unknown } }>(`/sales/${id}/payments`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
};
