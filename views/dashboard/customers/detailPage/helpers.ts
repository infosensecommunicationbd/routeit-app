import type { ApiCustomer } from '../../../../services/customers';

export const fullName = (c: ApiCustomer): string => {
  const parts = [c.first_name, c.last_name].filter(Boolean) as string[];
  return parts.join(' ') || c.name || 'Unknown';
};
