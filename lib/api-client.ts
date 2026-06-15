import * as SecureStore from 'expo-secure-store';

const envUrl = process.env.EXPO_PUBLIC_API_URL ?? 'https://apccsarlu.cloud/api/v1';
const BASE_URL = envUrl.endsWith('/api/v1') ? envUrl : `${envUrl}/api/v1`;

const KEYS = {
  ACCESS_TOKEN: 'apcc_access_token',
  REFRESH_TOKEN: 'apcc_refresh_token',
};

// ── Token helpers ─────────────────────────────────────────────────────────────

export const tokenStorage = {
  getAccess: () => SecureStore.getItemAsync(KEYS.ACCESS_TOKEN),
  getRefresh: () => SecureStore.getItemAsync(KEYS.REFRESH_TOKEN),
  setTokens: async (access: string, refresh: string) => {
    await SecureStore.setItemAsync(KEYS.ACCESS_TOKEN, access);
    await SecureStore.setItemAsync(KEYS.REFRESH_TOKEN, refresh);
  },
  clear: async () => {
    await SecureStore.deleteItemAsync(KEYS.ACCESS_TOKEN);
    await SecureStore.deleteItemAsync(KEYS.REFRESH_TOKEN);
  },
};

// ── Error class ───────────────────────────────────────────────────────────────

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// ── Refresh lock ──────────────────────────────────────────────────────────────

let isRefreshing = false;
let refreshPromise: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  const refreshToken = await tokenStorage.getRefresh();
  if (!refreshToken) throw new ApiError('No refresh token', 401, 'NO_REFRESH_TOKEN');

  const res = await fetch(`${BASE_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });

  if (!res.ok) {
    await tokenStorage.clear();
    throw new ApiError('Session expirée', 401, 'REFRESH_FAILED');
  }

  const data = await res.json();
  await tokenStorage.setTokens(data.accessToken, data.refreshToken);
  return data.accessToken;
}

// ── Core fetch wrapper ────────────────────────────────────────────────────────

export async function apiFetch<T = unknown>(
  path: string,
  init: RequestInit & { skipAuth?: boolean } = {},
): Promise<T> {
  const { skipAuth, ...options } = init;

  const makeRequest = async (token?: string | null) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const url = `${BASE_URL}${path}`;
    console.log(`[API] ${options.method ?? 'GET'} ${url}`);

    const res = await fetch(url, { ...options, headers });
    console.log(`[API] Response: ${res.status} ${url}`);

    if (res.status === 401 && !skipAuth) {
      // Try refreshing once
      if (!isRefreshing) {
        isRefreshing = true;
        refreshPromise = refreshAccessToken().finally(() => {
          isRefreshing = false;
          refreshPromise = null;
        });
      }
      const newToken = await refreshPromise!;
      // Retry with new token
      const retry = await fetch(`${BASE_URL}${path}`, {
        ...options,
        headers: { ...headers, Authorization: `Bearer ${newToken}` },
      });
      if (!retry.ok) {
        const errBody = await retry.json().catch(() => ({}));
        throw new ApiError(
          errBody.message ?? errBody.error ?? `HTTP ${retry.status}`,
          retry.status,
          errBody.error,
        );
      }
      return retry.json() as Promise<T>;
    }

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new ApiError(
        errBody.message ?? errBody.error ?? `HTTP ${res.status}`,
        res.status,
        errBody.error,
      );
    }

    return res.json() as Promise<T>;
  };

  if (skipAuth) return makeRequest();

  const token = await tokenStorage.getAccess();
  return makeRequest(token);
}
