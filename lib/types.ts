// ── Auth ─────────────────────────────────────────────────────────────────────

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  status: string;
  organizationId: string;
  instanceId: string;
  organization?: { id: string; name: string };
  instance?: { id: string; city: string };
  roles: Role[];
  requiresTwoFactor?: boolean;
  lastLogin?: string;
}

export interface Role {
  id: string;
  name: string;
  permissions: string[];
}

// ── Products ─────────────────────────────────────────────────────────────────

export interface Product {
  id: string;
  sku: string;
  name: string;
  unit: string;
  price: number;
  costPrice?: number;
  category?: string;
  stock: StockEntry[];
  createdAt?: string;
}

export interface StockEntry {
  quantity: number;
  reserved: number;
  instance?: { id: string; city: string };
}

// ── Clients ──────────────────────────────────────────────────────────────────

export interface Client {
  id: string;
  name: string;
  instanceId?: string;
  contact?: {
    phone?: string;
    email?: string;
    address?: string;
  };
  paymentTerms?: string;
  creditLimit?: number;
  createdAt?: string;
}

// ── Sales ─────────────────────────────────────────────────────────────────────

export type SaleStatus = 'INITIATED' | 'APPROVED' | 'DELIVERED' | 'CANCELLED';
export type PaymentStatus = 'PENDING' | 'PARTIAL' | 'PAID';
export type PaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'MOBILE_MONEY' | 'CHECK' | 'CREDIT';

export interface SaleItem {
  id: string;
  productId: string;
  quantity: number;
  unitPrice: number;
  total: number;
  product?: Product;
}

export interface Sale {
  id: string;
  referenceNumber: string;
  instanceId?: string;
  status: SaleStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  total: number | string;
  exchangeRate?: number;
  totalCDF?: number;
  paidAmount: number | string;
  notes?: string;
  createdAt: string;
  client?: Client;
  customerName?: string;
  retailer?: { id: string; name: string; address?: string };
  items: SaleItem[];
  createdBy?: { id: string; fullName: string };
  deliverySummary?: {
    totalOrdered: number;
    totalDelivered: number;
    totalRemaining: number;
    deliveryCount: number;
  };
}


export interface CreateSalePayload {
  clientId: string;
  items: { productId: string; quantity: number; unitPrice?: number }[];
  paymentMethod: PaymentMethod;
  notes?: string;
  createDelivery?: boolean;
}

export interface CreateRetailerSalePayload {
  retailerId: string;
  customerName: string;
  customerPhone?: string;
  paymentMethod: PaymentMethod;
  items: { productId: string; quantity: number; unitPrice: number }[];
  notes?: string;
}


// ── Cart ──────────────────────────────────────────────────────────────────────

export interface CartItem {
  product: Product;
  quantity: number;
  unitPrice: number;
}

// ── Pagination ────────────────────────────────────────────────────────────────

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages?: number;
  totalPages?: number;
}
