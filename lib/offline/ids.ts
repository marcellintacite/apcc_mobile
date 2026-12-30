import { createRequestKey } from '@/lib/pos/ids';

const LOCAL_ID_PREFIX = 'local_';

export function createLocalId(kind: string): string {
  return `${LOCAL_ID_PREFIX}${kind}_${createRequestKey()}`;
}

export function isLocalId(id: string | null | undefined): boolean {
  return typeof id === 'string' && id.startsWith(LOCAL_ID_PREFIX);
}

export function localReference(id: string, createdAt: string): string {
  const stamp = createdAt ? createdAt.slice(0, 10).replace(/-/g, '') : '';
  const suffix = id.replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase() || 'LOCAL';
  return `RS-${stamp}-${suffix}`;
}
