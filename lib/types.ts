// ── Auth ─────────────────────────────────────────────────────────────────────

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export interface TwoFactorChallenge {
  requiresTwoFactor: true;
  tempToken: string;
}

export type LoginResult = LoginResponse | TwoFactorChallenge;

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
