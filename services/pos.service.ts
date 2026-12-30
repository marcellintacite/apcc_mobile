import { apiFetch, ApiError } from '@/lib/api-client';
import { DEFAULT_CURRENCY } from '@/lib/pos/constants';
import { PosError } from '@/lib/pos/errors';
import { movementDirection } from '@/lib/pos/labels';
import { fromCents, parseQuantity, toCents } from '@/lib/pos/money';
import type {
  AddCashMovementInput,
  CashMovement,
  CashMovementType,
  CashSession,
  CashSessionCurrent,
  CashSessionDetail,
  CloseCashSessionInput,
  ClosedCashSessionSummary,
  ConfirmReceiptInput,
  CreateCustomerInput,
  CreatePosSaleInput,
  CreatePurchaseRequestInput,
  CustomersQuery,
  DepotCustomer,
  DepotCustomerDetail,
  OpenCashSessionInput,
  Paginated,
  Pagination,
  PaymentMethod,
  PosContext,
  PosSale,
  PosSaleItem,
  PosStockItem,
  Purchase,
  PurchaseItem,
  PurchaseRequest,
  PurchaseRequestStatus,
  PurchasesQuery,
  PurchaseStatus,
  ReceiptResult,
  RecordPaymentInput,
  RecordPaymentResult,
  RequestsQuery,
  SalePaymentMethod,
  SalePaymentStatus,
  SalesQuery,
  StockQuery,
} from '@/lib/pos/types';

export interface MutationOptions {
  idempotencyKey?: string;
}

/**
 * Contract consumed by the screens, backed by the real /api/v1/pos/* endpoints.
 */
export interface PosService {
  getContext(): Promise<PosContext>;
  getStock(query?: StockQuery): Promise<Paginated<PosStockItem>>;
  getCurrentCashSession(): Promise<CashSessionCurrent>;
  openCashSession(input: OpenCashSessionInput, opts?: MutationOptions): Promise<CashSession>;
  closeCashSession(
    id: string,
    input: CloseCashSessionInput,
    opts?: MutationOptions,
  ): Promise<ClosedCashSessionSummary>;
  addCashMovement(
    sessionId: string,
    input: AddCashMovementInput,
    opts?: MutationOptions,
  ): Promise<CashMovement>;
  getCashSessionDetail(id: string): Promise<CashSessionDetail>;
  listCustomers(query?: CustomersQuery): Promise<Paginated<DepotCustomer>>;
  getCustomer(id: string): Promise<DepotCustomerDetail>;
  createCustomer(input: CreateCustomerInput): Promise<DepotCustomer>;
  recordCustomerPayment(
    customerId: string,
    input: RecordPaymentInput,
    opts?: MutationOptions,
  ): Promise<RecordPaymentResult>;
  createSale(input: CreatePosSaleInput, opts?: MutationOptions): Promise<PosSale>;
  listSales(query?: SalesQuery): Promise<Paginated<PosSale>>;
  getSale(id: string): Promise<PosSale>;
  listPurchaseRequests(query?: RequestsQuery): Promise<Paginated<PurchaseRequest>>;
  createPurchaseRequest(
    input: CreatePurchaseRequestInput,
    opts?: MutationOptions,
  ): Promise<PurchaseRequest>;
  cancelPurchaseRequest(id: string): Promise<PurchaseRequest>;
  listPurchases(query?: PurchasesQuery): Promise<Paginated<Purchase>>;
  getPurchase(id: string): Promise<Purchase>;
  confirmReceipt(
    id: string,
    input: ConfirmReceiptInput,
    opts?: MutationOptions,
  ): Promise<ReceiptResult>;
}

const LIST_PAGE_SIZE = 100;
const NETWORK_ERROR_MESSAGE =
  'Connexion au serveur impossible. Vérifiez votre connexion puis réessayez.';

// ── Raw backend payloads ──────────────────────────────────────────────────────

interface PosEnvelope<T> {
  success?: boolean;
  data: T;
  pagination?: Pagination;
}

interface PosListData<T> {
  items?: T[];
}

interface RawInstance {
  id?: string;
  city?: string;
  timeZone?: string;
}

interface RawShop {
  id: string;
  name: string;
  address?: string | null;
  phone?: string | null;
  status?: string;
  instance?: RawInstance;
}

interface RawContext {
  shop: RawShop;
  vendeur?: {
    userId?: string;
    fullName?: string;
    email?: string;
    employeeId?: string | null;
  };
  permissions?: string[];
  currentCashSession?: {
    id: string;
    businessDate?: string;
    status?: string;
    openingCash?: string;
    expectedCash?: string;
    openedAt?: string;
  } | null;
  pendingOperations?: {
    dispatchedPurchases?: number;
    pendingPurchaseRequests?: number;
  };
}

interface RawStockItem {
  productId: string;
  sku?: string;
  name?: string;
  unit?: string;
  price?: string;
  quantity?: string;
  updatedAt?: string;
}

interface RawCustomer {
  id: string;
  name: string;
  phone?: string | null;
  address?: string | null;
  notes?: string | null;
  status?: string;
  creditLimit?: string;
  outstandingBalance?: string;
  currency?: string;
  isCompanyClient?: boolean;
  createdAt?: string;
}

interface RawCustomerPayment {
  id: string;
  customerId?: string;
  amount?: string;
  method?: string;
  reference?: string | null;
  notes?: string | null;
  createdAt?: string;
}

interface RawCreditSale {
  id: string;
  total?: string;
  paidAmount?: string;
  remainingBalance?: string;
  paymentStatus?: string;
  createdAt?: string;
}

interface RawSaleItem {
  productId: string;
  sku?: string;
  name?: string;
  unit?: string;
  quantity?: string;
  unitPrice?: string;
  listPrice?: string;
  total?: string;
}

interface RawSale {
  id: string;
  reference?: string;
  retailerId?: string;
  customer?: { id: string; name: string; phone?: string | null } | null;
  customerName?: string | null;
  status?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  total?: string;
  paidAmount?: string;
  remainingBalance?: string;
  currency?: string;
  cashSessionId?: string | null;
  notes?: string | null;
  items?: RawSaleItem[];
  itemsCount?: number;
  createdAt?: string;
}

interface RawRequestItem {
  id: string;
  productId: string;
  sku?: string;
  name?: string;
  unit?: string;
  requestedQuantity?: string;
  fulfilledQuantity?: string;
  remainingQuantity?: string;
}

interface RawRequest {
  id: string;
  status?: string;
  notes?: string | null;
  reviewNotes?: string | null;
  reviewedAt?: string | null;
  items?: RawRequestItem[];
  createdAt?: string;
}

interface RawPurchaseItem {
  id?: string;
  purchaseItemId?: string;
  productId: string;
  sku?: string;
  name?: string;
  unit?: string;
  quantity?: string;
  dispatchedQuantity?: string;
  unitPrice?: string;
  total?: string;
  lineTotal?: string;
  receivedQuantity?: string | null;
  discrepancyQuantity?: string | null;
}

interface RawPurchaseDiscrepancy {
  id: string;
  status?: string;
  missingQuantity?: string;
}

interface RawPurchase {
  id: string;
  retailerId?: string;
  requestId?: string | null;
  saleId?: string | null;
  status?: string;
  paymentStatus?: string;
  total?: string;
  expectedTotal?: string;
  confirmedTotal?: string;
  paidAmount?: string;
  notes?: string | null;
  dispatchedAt?: string | null;
  receivedAt?: string | null;
  receiptNotes?: string | null;
  discrepancyIds?: string[];
  items?: RawPurchaseItem[];
  discrepancies?: RawPurchaseDiscrepancy[];
  createdAt?: string;
}

interface RawConfirmPayload {
  id: string;
  status?: string;
  expectedTotal?: string;
  confirmedTotal?: string;
  receivedAt?: string | null;
  items?: RawPurchaseItem[];
  discrepancyIds?: string[];
  saleId?: string | null;
}

interface RawMovement {
  id: string;
  type?: string;
  direction?: string;
  amount?: string;
  description?: string;
  referenceType?: string | null;
  referenceId?: string | null;
  createdAt?: string;
}

interface RawCashSessionTotals {
  cashSalesTotal?: string;
  cashRepaymentsTotal?: string;
  cashExpensesTotal?: string;
  cashRemittancesTotal?: string;
  otherInTotal?: string;
  otherOutTotal?: string;
  totalIn?: string;
  totalOut?: string;
}

interface RawCashSession {
  id: string;
  retailerId?: string;
  businessDate?: string;
  status?: string;
  openingCash?: string;
  openingNotes?: string | null;
  closingNotes?: string | null;
  cashSalesTotal?: string;
  cashRepaymentsTotal?: string;
  cashExpensesTotal?: string;
  cashRemittancesTotal?: string;
  otherInTotal?: string;
  otherOutTotal?: string;
  totalIn?: string;
  totalOut?: string;
  expectedCash?: string;
  closingCountedCash?: string | null;
  difference?: string | null;
  openedAt?: string;
  closedAt?: string | null;
  totals?: RawCashSessionTotals;
  movements?: RawMovement[];
}

interface RawClosedSession {
  id: string;
  businessDate?: string;
  status?: string;
  expectedCash?: string | null;
  closingCountedCash?: string | null;
  difference?: string | null;
  closedAt?: string | null;
}

// ── Transport helpers ─────────────────────────────────────────────────────────

async function posRequest<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    return await apiFetch<T>(path, init);
  } catch (error) {
    if (error instanceof PosError) throw error;
    if (error instanceof ApiError) {
      throw new PosError(error.code ?? 'HTTP_ERROR', error.message, error.status, error.details);
    }
    throw new PosError('NETWORK_ERROR', NETWORK_ERROR_MESSAGE, 0);
  }
}

function buildQuery(
  params: Record<string, string | number | boolean | undefined | null>,
): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  }
  return parts.length > 0 ? `?${parts.join('&')}` : '';
}

function requestInit(method: 'POST' | 'PATCH', body: unknown, opts?: MutationOptions): RequestInit {
  const headers: Record<string, string> = {};
  if (opts?.idempotencyKey) headers['Idempotency-Key'] = opts.idempotencyKey;
  return {
    method,
    body: JSON.stringify(body),
    ...(Object.keys(headers).length > 0 ? { headers } : {}),
  };
}

function toPaginated<T>(res: PosEnvelope<PosListData<T>>): Paginated<T> {
  const items = res.data?.items ?? [];
  return {
    items,
    pagination:
      res.pagination ?? {
        page: 1,
        pageSize: items.length,
        totalItems: items.length,
        totalPages: items.length > 0 ? 1 : 0,
      },
  };
}

// ── Enum normalisers ──────────────────────────────────────────────────────────

function asSessionStatus(value?: string): 'OPEN' | 'CLOSED' {
  return value === 'CLOSED' ? 'CLOSED' : 'OPEN';
}

function asSalePaymentMethod(value?: string): SalePaymentMethod {
  return value === 'CREDIT' ? 'CREDIT' : 'CASH';
}

function asPaymentStatus(value?: string): SalePaymentStatus {
  return value === 'PARTIAL' || value === 'UNPAID' ? value : 'PAID';
}

function asPaymentMethod(value?: string): PaymentMethod {
  switch (value) {
    case 'MOBILE_MONEY':
    case 'BANK_TRANSFER':
    case 'CHEQUE':
    case 'CASH':
      return value;
    default:
      return 'CASH';
  }
}

function asMovementType(value?: string): CashMovementType {
  switch (value) {
    case 'CASH_SALE':
    case 'CUSTOMER_REPAYMENT':
    case 'SALE_CANCELLATION':
    case 'EXPENSE':
    case 'REMITTANCE':
    case 'OTHER_IN':
    case 'OTHER_OUT':
      return value;
    default:
      return 'OTHER_IN';
  }
}

function asRequestStatus(value?: string): PurchaseRequestStatus {
  switch (value) {
    case 'PARTIALLY_FULFILLED':
    case 'FULFILLED':
    case 'REJECTED':
    case 'CANCELLED':
    case 'PENDING':
      return value;
    default:
      return 'PENDING';
  }
}

function asPurchaseStatus(value?: string): PurchaseStatus {
  if (value === 'PARTIALLY_RECEIVED' || value === 'RECEIVED') return value;
  return 'DISPATCHED';
}

// ── Mappers ───────────────────────────────────────────────────────────────────

function deriveSaleReference(id: string, createdAt: string): string {
  const dateStamp = createdAt ? createdAt.slice(0, 10).replace(/-/g, '') : '';
  return `RS-${dateStamp}-${id.slice(-6).toUpperCase()}`;
}

function mapCashSession(raw: RawCashSession): CashSession {
  const totals = raw.totals ?? {};
  return {
    id: raw.id,
    retailerId: raw.retailerId ?? '',
    businessDate: raw.businessDate ?? '',
    status: asSessionStatus(raw.status),
    openingCash: raw.openingCash ?? '0.00',
    cashSalesTotal: raw.cashSalesTotal ?? totals.cashSalesTotal ?? '0.00',
    cashRepaymentsTotal: raw.cashRepaymentsTotal ?? totals.cashRepaymentsTotal ?? '0.00',
    cashExpensesTotal: raw.cashExpensesTotal ?? totals.cashExpensesTotal ?? '0.00',
    cashRemittancesTotal: raw.cashRemittancesTotal ?? totals.cashRemittancesTotal ?? '0.00',
    otherInTotal: raw.otherInTotal ?? totals.otherInTotal ?? '0.00',
    otherOutTotal: raw.otherOutTotal ?? totals.otherOutTotal ?? '0.00',
    expectedCash: raw.expectedCash ?? '0.00',
    openedAt: raw.openedAt ?? '',
    closedAt: raw.closedAt ?? null,
    notes: raw.openingNotes ?? null,
    closingCountedCash: raw.closingCountedCash ?? null,
    difference: raw.difference ?? null,
    closedNotes: raw.closingNotes ?? null,
  };
}

function mapClosedSession(
  raw: RawCashSession,
  fallback?: RawClosedSession | null,
): ClosedCashSessionSummary {
  const totals = raw.totals ?? {};
  return {
    id: raw.id,
    businessDate: raw.businessDate ?? fallback?.businessDate ?? '',
    status: 'CLOSED',
    openingCash: raw.openingCash ?? '0.00',
    totalIn: raw.totalIn ?? totals.totalIn ?? '0.00',
    totalOut: raw.totalOut ?? totals.totalOut ?? '0.00',
    expectedCash: raw.expectedCash ?? fallback?.expectedCash ?? '0.00',
    closingCountedCash: raw.closingCountedCash ?? fallback?.closingCountedCash ?? '0.00',
    difference: raw.difference ?? fallback?.difference ?? '0.00',
    closedAt: raw.closedAt ?? fallback?.closedAt ?? '',
  };
}

function mapMovement(raw: RawMovement): CashMovement {
  const type = asMovementType(raw.type);
  const direction =
    raw.direction === 'IN' || raw.direction === 'OUT' ? raw.direction : movementDirection(type);
  return {
    id: raw.id,
    type,
    amount: raw.amount ?? '0.00',
    description: raw.description ?? '',
    createdAt: raw.createdAt ?? '',
    reference: raw.referenceId ?? null,
    direction,
  };
}

function mapCustomer(raw: RawCustomer): DepotCustomer {
  return {
    id: raw.id,
    name: raw.name,
    phone: raw.phone ?? null,
    address: raw.address ?? null,
    status: raw.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
    outstandingBalance: raw.outstandingBalance ?? '0.00',
    currency: raw.currency ?? DEFAULT_CURRENCY,
    isCompanyClient: Boolean(raw.isCompanyClient),
    createdAt: raw.createdAt ?? '',
  };
}

function mapCreditSale(raw: RawCreditSale, customer: { id: string; name: string }): PosSale {
  const createdAt = raw.createdAt ?? '';
  return {
    id: raw.id,
    reference: deriveSaleReference(raw.id, createdAt),
    retailerId: '',
    customer,
    status: 'COMPLETED',
    paymentMethod: 'CREDIT',
    paymentStatus: asPaymentStatus(raw.paymentStatus),
    total: raw.total ?? '0.00',
    paidAmount: raw.paidAmount ?? '0.00',
    remainingBalance: raw.remainingBalance ?? '0.00',
    currency: DEFAULT_CURRENCY,
    cashSessionId: null,
    items: [],
    createdAt,
    notes: null,
  };
}

function mapSaleItem(raw: RawSaleItem): PosSaleItem {
  return {
    productId: raw.productId,
    name: raw.name ?? '',
    quantity: raw.quantity ?? '0.000',
    unitPrice: raw.unitPrice ?? '0.00',
    ...(raw.listPrice ? { listPrice: raw.listPrice } : {}),
    total: raw.total ?? '0.00',
  };
}

function mapSale(raw: RawSale): PosSale {
  const createdAt = raw.createdAt ?? '';
  const customer = raw.customer
    ? { id: raw.customer.id, name: raw.customer.name }
    : raw.customerName
      ? { id: '', name: raw.customerName }
      : null;
  return {
    id: raw.id,
    reference: raw.reference ?? deriveSaleReference(raw.id, createdAt),
    retailerId: raw.retailerId ?? '',
    customer,
    status: 'COMPLETED',
    paymentMethod: asSalePaymentMethod(raw.paymentMethod),
    paymentStatus: asPaymentStatus(raw.paymentStatus),
    total: raw.total ?? '0.00',
    paidAmount: raw.paidAmount ?? '0.00',
    remainingBalance: raw.remainingBalance ?? '0.00',
    currency: raw.currency ?? DEFAULT_CURRENCY,
    cashSessionId: raw.cashSessionId ?? null,
    items: (raw.items ?? []).map(mapSaleItem),
    createdAt,
    notes: raw.notes ?? null,
  };
}

function mapRequest(raw: RawRequest): PurchaseRequest {
  return {
    id: raw.id,
    status: asRequestStatus(raw.status),
    notes: raw.notes ?? null,
    items: (raw.items ?? []).map((item) => ({
      id: item.id,
      productId: item.productId,
      name: item.name ?? '',
      unit: item.unit ?? '',
      requestedQuantity: item.requestedQuantity ?? '0.000',
      fulfilledQuantity: item.fulfilledQuantity ?? '0.000',
      remainingQuantity: item.remainingQuantity ?? '0.000',
    })),
    createdAt: raw.createdAt ?? '',
  };
}

function mapPurchase(raw: RawPurchase): Purchase {
  const items: PurchaseItem[] = (raw.items ?? []).map((item) => ({
    id: item.id ?? item.purchaseItemId ?? '',
    productId: item.productId,
    name: item.name ?? '',
    unit: item.unit ?? '',
    dispatchedQuantity: item.dispatchedQuantity ?? item.quantity ?? '0.000',
    unitPrice: item.unitPrice ?? '0.00',
    lineTotal: item.lineTotal ?? item.total ?? '0.00',
    receivedQuantity: item.receivedQuantity ?? null,
    discrepancyQuantity: item.discrepancyQuantity ?? null,
  }));

  const hasReceived = items.some((item) => item.receivedQuantity !== null);
  const confirmedCents = hasReceived
    ? items.reduce((sum, item) => {
        const received = parseQuantity(item.receivedQuantity);
        if (received === null) return sum;
        return sum + Math.round(toCents(item.unitPrice) * received);
      }, 0)
    : 0;

  return {
    id: raw.id,
    status: asPurchaseStatus(raw.status),
    items,
    expectedTotal: raw.expectedTotal ?? raw.total ?? '0.00',
    confirmedTotal: raw.confirmedTotal ?? (hasReceived ? fromCents(confirmedCents) : null),
    createdAt: raw.createdAt ?? '',
    dispatchedAt: raw.dispatchedAt ?? null,
    receivedAt: raw.receivedAt ?? null,
    notes: raw.notes ?? null,
    receiptNotes: raw.receiptNotes ?? null,
    discrepancyIds: raw.discrepancyIds ?? (raw.discrepancies ?? []).map((d) => d.id),
    saleId: raw.saleId ?? null,
  };
}

function mapConfirmPayloadFallback(payload: RawConfirmPayload): Purchase {
  return {
    id: payload.id,
    status: asPurchaseStatus(payload.status),
    items: (payload.items ?? []).map((item) => ({
      id: item.purchaseItemId ?? item.id ?? '',
      productId: item.productId,
      name: item.name ?? '',
      unit: item.unit ?? '',
      dispatchedQuantity: item.dispatchedQuantity ?? item.quantity ?? '0.000',
      unitPrice: item.unitPrice ?? '0.00',
      lineTotal: item.lineTotal ?? item.total ?? '0.00',
      receivedQuantity: item.receivedQuantity ?? null,
      discrepancyQuantity: item.discrepancyQuantity ?? null,
    })),
    expectedTotal: payload.expectedTotal ?? '0.00',
    confirmedTotal: payload.confirmedTotal ?? null,
    createdAt: payload.receivedAt ?? '',
    dispatchedAt: null,
    receivedAt: payload.receivedAt ?? null,
    notes: null,
    receiptNotes: null,
    discrepancyIds: payload.discrepancyIds ?? [],
    saleId: payload.saleId ?? null,
  };
}

// ── Remote service ────────────────────────────────────────────────────────────

const remotePosService: PosService = {
  async getContext() {
    const res = await posRequest<PosEnvelope<RawContext>>('/pos/context');
    const raw = res.data;
    return {
      shop: {
        id: raw.shop.id,
        name: raw.shop.name,
        address: raw.shop.address ?? null,
        phone: raw.shop.phone ?? null,
        status: raw.shop.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
        instance: {
          id: raw.shop.instance?.id ?? '',
          city: raw.shop.instance?.city ?? '',
          timeZone: raw.shop.instance?.timeZone ?? 'UTC',
        },
      },
      vendeur: {
        userId: raw.vendeur?.userId ?? '',
        fullName: raw.vendeur?.fullName ?? '',
        email: raw.vendeur?.email ?? '',
        employeeId: raw.vendeur?.employeeId ?? null,
      },
      permissions: raw.permissions ?? [],
      currentCashSession: raw.currentCashSession
        ? {
            id: raw.currentCashSession.id,
            businessDate: raw.currentCashSession.businessDate ?? '',
            status: asSessionStatus(raw.currentCashSession.status),
            openingCash: raw.currentCashSession.openingCash ?? '0.00',
            expectedCash: raw.currentCashSession.expectedCash ?? '0.00',
            openedAt: raw.currentCashSession.openedAt ?? '',
          }
        : null,
      pendingOperations: {
        dispatchedPurchases: raw.pendingOperations?.dispatchedPurchases ?? 0,
        pendingPurchaseRequests: raw.pendingOperations?.pendingPurchaseRequests ?? 0,
      },
    };
  },

  async getStock(query) {
    const search = query?.search?.trim();
    const res = await posRequest<PosEnvelope<PosListData<RawStockItem>>>(
      `/pos/stock${buildQuery({
        search: search || undefined,
        inStockOnly: query?.inStockOnly ? 'true' : undefined,
        page: query?.page,
        pageSize: query?.pageSize ?? LIST_PAGE_SIZE,
      })}`,
    );
    const { items, pagination } = toPaginated(res);
    return {
      items: items.map((raw) => ({
        productId: raw.productId,
        sku: raw.sku ?? '',
        name: raw.name ?? '',
        unit: raw.unit ?? '',
        price: raw.price ?? '0.00',
        quantity: raw.quantity ?? '0.000',
        updatedAt: raw.updatedAt ?? '',
      })),
      pagination,
    };
  },

  async getCurrentCashSession() {
    const res = await posRequest<
      PosEnvelope<{ session?: RawCashSession | null; lastClosedSession?: RawClosedSession | null }>
    >('/pos/cash-sessions/current');
    const data = res.data;
    if (data.session) {
      return { session: mapCashSession(data.session), lastClosedSession: null };
    }
    const closed = data.lastClosedSession ?? null;
    if (!closed) {
      return { session: null, lastClosedSession: null };
    }
    const detail = await posRequest<PosEnvelope<{ session: RawCashSession }>>(
      `/pos/cash-sessions/${encodeURIComponent(closed.id)}`,
    );
    return {
      session: null,
      lastClosedSession: mapClosedSession(detail.data.session, closed),
    };
  },

  async openCashSession(input, opts) {
    const res = await posRequest<PosEnvelope<{ session: RawCashSession }>>(
      '/pos/cash-sessions/open',
      requestInit(
        'POST',
        {
          openingCash: input.openingCash,
          ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
        },
        opts,
      ),
    );
    return mapCashSession(res.data.session);
  },

  async closeCashSession(id, input, opts) {
    const res = await posRequest<PosEnvelope<{ session: RawCashSession }>>(
      `/pos/cash-sessions/${encodeURIComponent(id)}/close`,
      requestInit(
        'POST',
        {
          closingCountedCash: input.closingCountedCash,
          ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
        },
        opts,
      ),
    );
    return mapClosedSession(res.data.session);
  },

  async addCashMovement(sessionId, input, opts) {
    const res = await posRequest<PosEnvelope<{ movement: RawMovement }>>(
      `/pos/cash-sessions/${encodeURIComponent(sessionId)}/movements`,
      requestInit(
        'POST',
        {
          type: input.type,
          amount: input.amount,
          description: input.description,
        },
        opts,
      ),
    );
    return mapMovement(res.data.movement);
  },

  async getCashSessionDetail(id) {
    const res = await posRequest<PosEnvelope<{ session: RawCashSession }>>(
      `/pos/cash-sessions/${encodeURIComponent(id)}`,
    );
    const raw = res.data.session;
    return {
      session: mapCashSession(raw),
      movements: (raw.movements ?? []).map(mapMovement),
    };
  },

  async listCustomers(query) {
    const search = query?.search?.trim();
    const res = await posRequest<PosEnvelope<PosListData<RawCustomer>>>(
      `/pos/customers${buildQuery({
        search: search || undefined,
        page: query?.page,
        pageSize: query?.pageSize ?? LIST_PAGE_SIZE,
      })}`,
    );
    const { items, pagination } = toPaginated(res);
    return { items: items.map(mapCustomer), pagination };
  },

  async getCustomer(id) {
    const res = await posRequest<
      PosEnvelope<{
        customer: RawCustomer;
        creditSales?: RawCreditSale[];
        payments?: RawCustomerPayment[];
      }>
    >(`/pos/customers/${encodeURIComponent(id)}`);
    const data = res.data;
    const customer = mapCustomer(data.customer);
    return {
      ...customer,
      creditSales: (data.creditSales ?? []).map((sale) =>
        mapCreditSale(sale, { id: customer.id, name: customer.name }),
      ),
      payments: (data.payments ?? []).map((payment) => ({
        id: payment.id,
        amount: payment.amount ?? '0.00',
        method: asPaymentMethod(payment.method),
        reference: payment.reference ?? null,
        notes: payment.notes ?? null,
        createdAt: payment.createdAt ?? '',
        saleId: null,
      })),
    };
  },

  async createCustomer(input) {
    const res = await posRequest<PosEnvelope<{ customer: RawCustomer }>>(
      '/pos/customers',
      requestInit('POST', {
        name: input.name,
        ...(input.phone?.trim() ? { phone: input.phone.trim() } : {}),
        ...(input.address?.trim() ? { address: input.address.trim() } : {}),
      }),
    );
    return mapCustomer(res.data.customer);
  },

  async recordCustomerPayment(customerId, input, opts) {
    const res = await posRequest<
      PosEnvelope<{
        payment: RawCustomerPayment;
        allocations?: { saleId: string; amount?: string }[];
        outstandingBalance?: string;
      }>
    >(
      `/pos/customers/${encodeURIComponent(customerId)}/payments`,
      requestInit(
        'POST',
        {
          amount: input.amount,
          method: input.method,
          ...(input.saleId ? { saleId: input.saleId } : {}),
          ...(input.reference?.trim() ? { reference: input.reference.trim() } : {}),
          ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
        },
        opts,
      ),
    );
    const data = res.data;
    return {
      payment: {
        id: data.payment.id,
        amount: data.payment.amount ?? '0.00',
        method: asPaymentMethod(data.payment.method),
        reference: data.payment.reference ?? null,
        notes: data.payment.notes ?? null,
        createdAt: data.payment.createdAt ?? '',
        saleId: null,
      },
      allocations: (data.allocations ?? []).map((allocation) => ({
        saleId: allocation.saleId,
        amount: allocation.amount ?? '0.00',
      })),
      outstandingBalance: data.outstandingBalance ?? '0.00',
    };
  },

  async createSale(input, opts) {
    const idempotencyKey = opts?.idempotencyKey ?? input.clientRequestId;
    const res = await posRequest<PosEnvelope<{ sale: RawSale }>>(
      '/pos/sales',
      requestInit(
        'POST',
        {
          items: input.items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            ...(item.unitPrice !== undefined ? { unitPrice: item.unitPrice } : {}),
          })),
          paymentMethod: input.paymentMethod,
          ...(input.customerId ? { customerId: input.customerId } : {}),
          ...(input.customerName?.trim() ? { customerName: input.customerName.trim() } : {}),
          ...(input.initialPaymentAmount !== undefined
            ? { initialPaymentAmount: input.initialPaymentAmount }
            : {}),
          ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
          ...(input.clientRequestId ? { clientRequestId: input.clientRequestId } : {}),
        },
        idempotencyKey ? { idempotencyKey } : undefined,
      ),
    );
    return mapSale(res.data.sale);
  },

  async listSales(query) {
    const filter = query?.filter ?? 'ALL';
    const res = await posRequest<PosEnvelope<PosListData<RawSale>>>(
      `/pos/sales${buildQuery({
        status: 'COMPLETED',
        paymentStatus: filter === 'PAID' ? 'PAID' : undefined,
        date: query?.date || undefined,
        page: query?.page,
        pageSize: query?.pageSize ?? LIST_PAGE_SIZE,
      })}`,
    );
    const { items, pagination } = toPaginated(res);
    const mapped = items.map(mapSale);
    return {
      items:
        filter === 'CREDIT' ? mapped.filter((sale) => sale.paymentMethod === 'CREDIT') : mapped,
      pagination,
    };
  },

  async getSale(id) {
    const res = await posRequest<PosEnvelope<{ sale: RawSale }>>(
      `/pos/sales/${encodeURIComponent(id)}`,
    );
    return mapSale(res.data.sale);
  },

  async listPurchaseRequests(query) {
    const res = await posRequest<PosEnvelope<PosListData<RawRequest>>>(
      `/pos/purchase-requests${buildQuery({
        status: query?.status,
        page: query?.page,
        pageSize: query?.pageSize ?? LIST_PAGE_SIZE,
      })}`,
    );
    const { items, pagination } = toPaginated(res);
    return { items: items.map(mapRequest), pagination };
  },

  async createPurchaseRequest(input, opts) {
    const res = await posRequest<PosEnvelope<{ request: RawRequest }>>(
      '/pos/purchase-requests',
      requestInit(
        'POST',
        {
          items: input.items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
          ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
        },
        opts,
      ),
    );
    return mapRequest(res.data.request);
  },

  async cancelPurchaseRequest(id) {
    const res = await posRequest<PosEnvelope<{ request: RawRequest }>>(
      `/pos/purchase-requests/${encodeURIComponent(id)}/cancel`,
      { method: 'POST' },
    );
    return mapRequest(res.data.request);
  },

  async listPurchases(query) {
    const res = await posRequest<PosEnvelope<PosListData<RawPurchase>>>(
      `/pos/purchases${buildQuery({
        status: query?.status,
        page: query?.page,
        pageSize: query?.pageSize ?? LIST_PAGE_SIZE,
      })}`,
    );
    const { items, pagination } = toPaginated(res);
    return { items: items.map(mapPurchase), pagination };
  },

  async getPurchase(id) {
    const res = await posRequest<PosEnvelope<{ purchase: RawPurchase }>>(
      `/pos/purchases/${encodeURIComponent(id)}`,
    );
    return mapPurchase(res.data.purchase);
  },

  async confirmReceipt(id, input, opts) {
    const res = await posRequest<PosEnvelope<{ purchase: RawConfirmPayload }>>(
      `/pos/purchases/${encodeURIComponent(id)}/confirm-receipt`,
      requestInit(
        'POST',
        {
          items: input.items.map((item) => ({
            purchaseItemId: item.purchaseItemId,
            receivedQuantity: item.receivedQuantity,
            ...(item.notes?.trim() ? { notes: item.notes.trim() } : {}),
          })),
          ...(input.receiptNotes?.trim() ? { receiptNotes: input.receiptNotes.trim() } : {}),
        },
        opts,
      ),
    );
    const payload = res.data.purchase;

    let base: Purchase;
    try {
      const detail = await posRequest<PosEnvelope<{ purchase: RawPurchase }>>(
        `/pos/purchases/${encodeURIComponent(id)}`,
      );
      base = mapPurchase(detail.data.purchase);
    } catch {
      base = mapConfirmPayloadFallback(payload);
    }

    const discrepancyIds = payload.discrepancyIds ?? base.discrepancyIds ?? [];
    const saleId = payload.saleId ?? base.saleId ?? null;
    const purchase: Purchase = {
      ...base,
      status: asPurchaseStatus(payload.status ?? base.status),
      expectedTotal: payload.expectedTotal ?? base.expectedTotal,
      confirmedTotal: payload.confirmedTotal ?? base.confirmedTotal ?? null,
      receivedAt: payload.receivedAt ?? base.receivedAt ?? null,
      discrepancyIds,
      saleId,
    };

    return { purchase, discrepancyIds, saleId };
  },
};

export const posService: PosService = remotePosService;
