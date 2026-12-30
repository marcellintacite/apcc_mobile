export class PosError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: Record<string, unknown>;

  constructor(code: string, message: string, status = 400, details?: Record<string, unknown>) {
    super(message);
    this.name = 'PosError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function isPosError(error: unknown): error is PosError {
  return error instanceof PosError;
}

export function getPosErrorCode(error: unknown): string | undefined {
  return isPosError(error) ? error.code : undefined;
}

export function getErrorMessage(error: unknown, fallback = 'Une erreur est survenue. Réessayez.'): string {
  if (isPosError(error)) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export const POS_ERROR_CODES = {
  validation: 'VALIDATION_ERROR',
  noAssignedShop: 'NO_ASSIGNED_SHOP',
  shopInactive: 'SHOP_INACTIVE',
  noOpenSession: 'NO_OPEN_CASH_SESSION',
  sessionClosed: 'SESSION_CLOSED',
  sessionAlreadyClosed: 'SESSION_ALREADY_CLOSED',
  openSessionExists: 'OPEN_SESSION_ALREADY_EXISTS',
  customerRequiredForCredit: 'CUSTOMER_REQUIRED_FOR_CREDIT_SALE',
  initialPaymentExceedsTotal: 'INITIAL_PAYMENT_EXCEEDS_TOTAL',
  insufficientStock: 'INSUFFICIENT_DEPOT_STOCK',
  productNotInDepotStock: 'PRODUCT_NOT_IN_DEPOT_STOCK',
  paymentExceedsOutstanding: 'PAYMENT_EXCEEDS_OUTSTANDING',
  duplicateRecord: 'DUPLICATE_RECORD',
  receivedExceedsDispatched: 'RECEIVED_EXCEEDS_DISPATCHED',
  receiptItemsIncomplete: 'RECEIPT_ITEMS_INCOMPLETE',
  purchaseAlreadyReceived: 'PURCHASE_ALREADY_RECEIVED',
  requestNotCancellable: 'REQUEST_NOT_CANCELLABLE',
  productNotFound: 'PRODUCT_NOT_FOUND',
  customerNotFound: 'CUSTOMER_NOT_FOUND',
  saleNotFound: 'SALE_NOT_FOUND',
  requestNotFound: 'REQUEST_NOT_FOUND',
  purchaseNotFound: 'PURCHASE_NOT_FOUND',
  sessionNotFound: 'SESSION_NOT_FOUND',
} as const;
