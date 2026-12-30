// Domain types mirroring the /api/v1/pos/* contract (see manapc-backend docs/APCC_MOBILE_POS_API.md).
// Money and quantities are decimal strings; dates are ISO-8601; businessDate is YYYY-MM-DD.

export interface Pagination {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface Paginated<T> {
  items: T[];
  pagination: Pagination;
}

export interface PosInstance {
  id: string;
  city: string;
  timeZone: string;
}

export interface PosShop {
  id: string;
  name: string;
  address?: string | null;
  phone?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  instance: PosInstance;
}

export interface PosVendeur {
  userId: string;
  fullName: string;
  email: string;
  employeeId?: string | null;
}

export type CashSessionStatus = 'OPEN' | 'CLOSED';

export interface CashSession {
  id: string;
  retailerId: string;
  businessDate: string;
  status: CashSessionStatus;
  openingCash: string;
  cashSalesTotal: string;
  cashRepaymentsTotal: string;
  cashExpensesTotal: string;
  cashRemittancesTotal: string;
  otherInTotal: string;
  otherOutTotal: string;
  expectedCash: string;
  openedAt: string;
  closedAt?: string | null;
  notes?: string | null;
  closingCountedCash?: string | null;
  difference?: string | null;
  closedNotes?: string | null;
}

export interface ClosedCashSessionSummary {
  id: string;
  businessDate: string;
  status: 'CLOSED';
  openingCash: string;
  totalIn: string;
  totalOut: string;
  expectedCash: string;
  closingCountedCash: string;
  difference: string;
  closedAt: string;
}

export interface CashSessionCurrent {
  session: CashSession | null;
  lastClosedSession?: ClosedCashSessionSummary | null;
}

export type ManualMovementType = 'EXPENSE' | 'REMITTANCE' | 'OTHER_IN' | 'OTHER_OUT';
export type CashMovementType =
  | 'CASH_SALE'
  | 'CUSTOMER_REPAYMENT'
  | 'SALE_CANCELLATION'
  | ManualMovementType;

export interface CashMovement {
  id: string;
  type: CashMovementType;
  amount: string;
  description: string;
  createdAt: string;
  reference?: string | null;
  direction: 'IN' | 'OUT';
}

export interface CashSessionDetail {
  session: CashSession;
  movements: CashMovement[];
}

export interface PosStockItem {
  productId: string;
  sku: string;
  name: string;
  unit: string;
  price: string;
  quantity: string;
  updatedAt: string;
}

export interface DepotCustomer {
  id: string;
  name: string;
  phone?: string | null;
  address?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  outstandingBalance: string;
  currency: string;
  isCompanyClient: boolean;
  createdAt: string;
}

export type PaymentMethod = 'CASH' | 'MOBILE_MONEY' | 'BANK_TRANSFER' | 'CHEQUE';

export interface CustomerPayment {
  id: string;
  amount: string;
  method: PaymentMethod;
  reference?: string | null;
  notes?: string | null;
  createdAt: string;
  saleId?: string | null;
}

export type SalePaymentMethod = 'CASH' | 'CREDIT';
export type SalePaymentStatus = 'PAID' | 'PARTIAL' | 'UNPAID';

export interface PosSaleItem {
  productId: string;
  name: string;
  quantity: string;
  unitPrice: string;
  listPrice?: string;
  total: string;
}

export interface PosSale {
  id: string;
  reference: string;
  retailerId: string;
  customer: { id: string; name: string } | null;
  status: 'COMPLETED';
  paymentMethod: SalePaymentMethod;
  paymentStatus: SalePaymentStatus;
  total: string;
  paidAmount: string;
  remainingBalance: string;
  currency: string;
  cashSessionId: string | null;
  items: PosSaleItem[];
  createdAt: string;
  notes?: string | null;
}

export interface DepotCustomerDetail extends DepotCustomer {
  creditSales: PosSale[];
  payments: CustomerPayment[];
}

export type PurchaseRequestStatus =
  | 'PENDING'
  | 'PARTIALLY_FULFILLED'
  | 'FULFILLED'
  | 'REJECTED'
  | 'CANCELLED';

export interface PurchaseRequestItem {
  id: string;
  productId: string;
  name: string;
  unit: string;
  requestedQuantity: string;
  fulfilledQuantity: string;
  remainingQuantity: string;
}

export interface PurchaseRequest {
  id: string;
  status: PurchaseRequestStatus;
  notes?: string | null;
  items: PurchaseRequestItem[];
  createdAt: string;
}

export type PurchaseStatus = 'DISPATCHED' | 'PARTIALLY_RECEIVED' | 'RECEIVED';

export interface PurchaseItem {
  id: string;
  productId: string;
  name: string;
  unit: string;
  dispatchedQuantity: string;
  unitPrice: string;
  lineTotal: string;
  receivedQuantity?: string | null;
  discrepancyQuantity?: string | null;
}

export interface Purchase {
  id: string;
  status: PurchaseStatus;
  items: PurchaseItem[];
  expectedTotal: string;
  confirmedTotal?: string | null;
  createdAt: string;
  dispatchedAt?: string | null;
  receivedAt?: string | null;
  notes?: string | null;
  receiptNotes?: string | null;
  discrepancyIds?: string[];
  saleId?: string | null;
}

export interface ReceiptResult {
  purchase: Purchase;
  discrepancyIds: string[];
  saleId: string | null;
}

export interface PosContext {
  shop: PosShop;
  vendeur: PosVendeur;
  permissions: string[];
  currentCashSession: Pick<
    CashSession,
    'id' | 'businessDate' | 'status' | 'openingCash' | 'expectedCash' | 'openedAt'
  > | null;
  pendingOperations: {
    dispatchedPurchases: number;
    pendingPurchaseRequests: number;
  };
}

export interface StockQuery {
  search?: string;
  inStockOnly?: boolean;
  page?: number;
  pageSize?: number;
}

export interface CustomersQuery {
  search?: string;
  page?: number;
  pageSize?: number;
}

export type SalesFilter = 'ALL' | 'PAID' | 'CREDIT';

export interface SalesQuery {
  filter?: SalesFilter;
  date?: string;
  page?: number;
  pageSize?: number;
}

export interface RequestsQuery {
  status?: PurchaseRequestStatus;
  page?: number;
  pageSize?: number;
}

export interface PurchasesQuery {
  status?: PurchaseStatus;
  page?: number;
  pageSize?: number;
}

export interface CreatePosSaleInput {
  items: { productId: string; quantity: number; unitPrice?: string }[];
  paymentMethod: SalePaymentMethod;
  customerId?: string;
  customerName?: string;
  initialPaymentAmount?: string;
  notes?: string;
  clientRequestId?: string;
}

export interface RecordPaymentInput {
  amount: string;
  method: PaymentMethod;
  saleId?: string;
  reference?: string;
  notes?: string;
}

export interface RecordPaymentResult {
  payment: CustomerPayment;
  allocations: { saleId: string; amount: string }[];
  outstandingBalance: string;
}

export interface ConfirmReceiptInput {
  items: { purchaseItemId: string; receivedQuantity: string; notes?: string }[];
  receiptNotes?: string;
}

export interface CreatePurchaseRequestInput {
  items: { productId: string; quantity: string }[];
  notes?: string;
}

export interface OpenCashSessionInput {
  openingCash: string;
  notes?: string;
}

export interface CloseCashSessionInput {
  closingCountedCash: string;
  notes?: string;
}

export interface AddCashMovementInput {
  type: ManualMovementType;
  amount: string;
  description: string;
}

export interface CreateCustomerInput {
  name: string;
  phone?: string;
  address?: string;
}
