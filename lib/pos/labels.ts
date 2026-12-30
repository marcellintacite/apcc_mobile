import type { Tone } from '@/lib/design/tokens';
import type {
  CashMovementType,
  CashSessionStatus,
  PaymentMethod,
  PurchaseRequestStatus,
  PurchaseStatus,
  SalePaymentMethod,
  SalePaymentStatus,
} from '@/lib/pos/types';

export interface StatusMeta {
  label: string;
  tone: Tone;
}

export const SESSION_STATUS: Record<CashSessionStatus, StatusMeta> = {
  OPEN: { label: 'Ouverte', tone: 'success' },
  CLOSED: { label: 'Clôturée', tone: 'neutral' },
};

export const PAYMENT_STATUS: Record<SalePaymentStatus, StatusMeta> = {
  PAID: { label: 'Payée', tone: 'success' },
  PARTIAL: { label: 'Partiellement payée', tone: 'warning' },
  UNPAID: { label: 'Non payée', tone: 'warning' },
};

export const REQUEST_STATUS: Record<PurchaseRequestStatus, StatusMeta> = {
  PENDING: { label: 'En attente', tone: 'warning' },
  PARTIALLY_FULFILLED: { label: 'Partiellement servie', tone: 'info' },
  FULFILLED: { label: 'Servie', tone: 'success' },
  REJECTED: { label: 'Refusée', tone: 'error' },
  CANCELLED: { label: 'Annulée', tone: 'neutral' },
};

export const PURCHASE_STATUS: Record<PurchaseStatus, StatusMeta> = {
  DISPATCHED: { label: 'À réceptionner', tone: 'info' },
  PARTIALLY_RECEIVED: { label: 'Reçue partiellement', tone: 'warning' },
  RECEIVED: { label: 'Reçue', tone: 'success' },
};

export const SALE_METHOD_LABEL: Record<SalePaymentMethod, string> = {
  CASH: 'Espèces',
  CREDIT: 'Crédit',
};

export const SALE_METHOD_ICON: Record<SalePaymentMethod, string> = {
  CASH: 'cash',
  CREDIT: 'credit-card-outline',
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  CASH: 'Espèces',
  MOBILE_MONEY: 'Mobile Money',
  BANK_TRANSFER: 'Virement bancaire',
  CHEQUE: 'Chèque',
};

export const PAYMENT_METHOD_ICON: Record<PaymentMethod, string> = {
  CASH: 'cash',
  MOBILE_MONEY: 'cellphone',
  BANK_TRANSFER: 'bank-transfer',
  CHEQUE: 'checkbook',
};

export const PAYMENT_METHOD_OPTIONS: { value: PaymentMethod; label: string; icon: string }[] = [
  { value: 'CASH', label: PAYMENT_METHOD_LABEL.CASH, icon: PAYMENT_METHOD_ICON.CASH },
  { value: 'MOBILE_MONEY', label: PAYMENT_METHOD_LABEL.MOBILE_MONEY, icon: PAYMENT_METHOD_ICON.MOBILE_MONEY },
  { value: 'BANK_TRANSFER', label: PAYMENT_METHOD_LABEL.BANK_TRANSFER, icon: PAYMENT_METHOD_ICON.BANK_TRANSFER },
  { value: 'CHEQUE', label: PAYMENT_METHOD_LABEL.CHEQUE, icon: PAYMENT_METHOD_ICON.CHEQUE },
];

export const MOVEMENT_TYPE_LABEL: Record<CashMovementType, string> = {
  CASH_SALE: 'Vente en espèces',
  CUSTOMER_REPAYMENT: 'Remboursement en espèces',
  SALE_CANCELLATION: 'Annulation de vente',
  EXPENSE: 'Dépense',
  REMITTANCE: 'Versement',
  OTHER_IN: 'Autre entrée',
  OTHER_OUT: 'Autre sortie',
};

export const MOVEMENT_TYPE_ICON: Record<CashMovementType, string> = {
  CASH_SALE: 'cart-outline',
  CUSTOMER_REPAYMENT: 'cash-refund',
  SALE_CANCELLATION: 'cart-remove',
  EXPENSE: 'cash-minus',
  REMITTANCE: 'bank-transfer-out',
  OTHER_IN: 'plus-circle-outline',
  OTHER_OUT: 'minus-circle-outline',
};

export const MANUAL_MOVEMENT_OPTIONS: {
  value: 'EXPENSE' | 'REMITTANCE' | 'OTHER_IN' | 'OTHER_OUT';
  label: string;
  description: string;
  icon: string;
  direction: 'IN' | 'OUT';
}[] = [
  { value: 'EXPENSE', label: 'Dépense', description: 'Sortie d’argent pour une dépense du dépôt', icon: 'cash-minus', direction: 'OUT' },
  { value: 'REMITTANCE', label: 'Versement', description: 'Argent versé à la compagnie ou déposé', icon: 'bank-transfer-out', direction: 'OUT' },
  { value: 'OTHER_IN', label: 'Autre entrée', description: 'Autre encaissement en espèces', icon: 'plus-circle-outline', direction: 'IN' },
  { value: 'OTHER_OUT', label: 'Autre sortie', description: 'Autre sortie d’espèces', icon: 'minus-circle-outline', direction: 'OUT' },
];

export function movementDirection(type: CashMovementType): 'IN' | 'OUT' {
  return type === 'CASH_SALE' || type === 'CUSTOMER_REPAYMENT' || type === 'OTHER_IN' ? 'IN' : 'OUT';
}
