import { apiFetch, ApiError } from '@/lib/api-client';
import type { LoginResponse, LoginResult, User } from '@/lib/types';

export const authService = {
  login: (email: string, password: string) =>
    apiFetch<LoginResult>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      skipAuth: true,
    }),

  verify2FA: async (tempToken: string, code: string): Promise<LoginResponse> => {
    // Backend /auth/2fa/verify returns `token` (not `accessToken` like /auth/login)
    const res = await apiFetch<LoginResponse & { token?: string }>('/auth/2fa/verify', {
      method: 'POST',
      body: JSON.stringify({ tempToken, code }),
      skipAuth: true,
    });
    const accessToken = res.accessToken ?? res.token;
    if (!accessToken) {
      throw new ApiError('Réponse de connexion invalide.', 500, 'INVALID_AUTH_RESPONSE');
    }
    return { accessToken, refreshToken: res.refreshToken, user: res.user };
  },

  logout: () =>
    apiFetch<{ message: string }>('/auth/logout', { method: 'POST' }),

  me: () =>
    apiFetch<{ success: boolean; data: User }>('/auth/me'),

  permissions: () =>
    apiFetch<{ success: boolean; data: { permissions: string[]; isSuperAdmin: boolean } }>(
      '/auth/me/permissions',
    ),
};
