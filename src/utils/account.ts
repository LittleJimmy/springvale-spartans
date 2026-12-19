export type AccountRole = 'admin' | 'coach' | 'player';

export interface AccountSummary {
  userId: string;
  fullName: string;
  email: string;
  role: AccountRole;
  teamNames: string[];
}

export function isAccountRole(value: string | null | undefined): value is AccountRole {
  return value === 'admin' || value === 'coach' || value === 'player';
}
