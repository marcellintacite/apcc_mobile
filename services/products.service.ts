import { apiFetch } from '@/lib/api-client';
import type { Product, Pagination } from '@/lib/types';

interface ProductsResponse {
  products: Product[];
  pagination: Pagination;
}

export const productsService = {
  list: (params?: {
    page?: number;
    limit?: number;
    search?: string;
    category?: string;
    instanceId?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.search) qs.set('search', params.search);
    if (params?.category) qs.set('category', params.category);
    if (params?.instanceId) qs.set('instanceId', params.instanceId);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<ProductsResponse>(`/products${query}`);
  },

  getById: (id: string) =>
    apiFetch<{ success: boolean; data: { product: Product } }>(`/products/${id}`),
};
