import { apiFetch } from '@/lib/api-client';

export interface RetailerShop {
  id: string;
  name: string;
  address?: string;
  phone?: string;
  status: 'ACTIVE' | 'INACTIVE';
  instanceId?: string;
  manager?: {
    firstName: string;
    lastName: string;
    phone?: string;
  };
  _count?: {
    purchases: number;
    sales: number;
    stock: number;
  };
}

export interface ShopStockItem {
  id: string;
  retailerId: string;
  productId: string;
  quantity: string; // comes as string from API
  reserved: string;
  product: {
    id: string;
    sku: string;
    name: string;
    unit: string;
    price: string; // comes as string from API
    category: string;
  };
}

export const retailersService = {
  getShops: (params?: { search?: string; status?: string; myShops?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.status) qs.set('status', params.status);
    if (params?.myShops) qs.set('myShops', 'true');
    qs.set('limit', '50');
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<{ shops: RetailerShop[]; pagination: any }>(`/retailers/shops${query}`);
  },

  getShopStock: async (shopId: string) => {
    const res = await apiFetch<{ success: boolean; data: { stock: ShopStockItem[] } }>(
      `/retailers/shops/${shopId}/stock`,
    );
    // API wraps stock inside { success, data: { stock: [] } }
    return { stock: res?.data?.stock ?? [] };
  },

  getShopById: (shopId: string) =>
    apiFetch<{ success: boolean; data: { retailerShop: RetailerShop } }>(`/retailers/shops/${shopId}`),
};
