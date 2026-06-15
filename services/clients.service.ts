import { apiFetch } from '@/lib/api-client';
import type { Client, Pagination } from '@/lib/types';

interface ClientsResponse {
  clients: Client[];
  pagination: Pagination;
}

interface AllClientsResponse {
  clients: Client[];
  total: number;
}

export const clientsService = {
  list: (params?: { search?: string; page?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<ClientsResponse>(`/commercial/clients${query}`);
  },

  all: () => apiFetch<AllClientsResponse>('/commercial/clients/all'),

  create: (data: {
    name: string;
    contact?: { phone?: string; email?: string; address?: string };
    terms?: string;
    creditLimit?: number;
  }) =>
    apiFetch<{ success: boolean; message: string; data: { client: Client } }>('/commercial/clients', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
};
