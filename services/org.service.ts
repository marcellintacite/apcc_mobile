import { apiFetch } from '@/lib/api-client';

export interface OrgInfo {
  id: string;
  name: string;
  logo?: string;
  legalInfo: {
    rccm: string;
    taxNumber: string;
    nationalId: string;
    phone: string;
    address: string;
  };
}

export interface InstanceInfo {
  id: string;
  city: string;
  address: string;
  timeZone: string;
}

export const orgService = {
  getOrg: (id: string = 'org_default') => 
    apiFetch<{ success: boolean; data: OrgInfo }>(`/organizations/${id}`),
  
  getInstances: () => 
    apiFetch<{ success: boolean; data: InstanceInfo[] }>('/instances'),
};
