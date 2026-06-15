import { apiFetch } from '@/lib/api-client';
import type { User, LoginResponse } from '@/lib/types';
import type { InstanceInfo } from './org.service';

export const authService = {
  login: (email: string, password: string) =>
    apiFetch<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      skipAuth: true,
    }),

  verify2FA: (tempToken: string, code: string) =>
    apiFetch<LoginResponse>('/auth/2fa/verify', {
      method: 'POST',
      body: JSON.stringify({ tempToken, code }),
      skipAuth: true,
    }),

  logout: () =>
    apiFetch<{ message: string }>('/auth/logout', { method: 'POST' }),

  me: () =>
    apiFetch<{ success: boolean; data: User }>('/auth/me'),

  permissions: () =>
    apiFetch<{ success: boolean; data: { permissions: string[]; isSuperAdmin: boolean } }>(
      '/auth/me/permissions',
    ),

  meInstance: () =>
    apiFetch<{ success: boolean; data: InstanceInfo & { organization: { name: string } } }>(
      '/auth/me/instance',
    ),
};
