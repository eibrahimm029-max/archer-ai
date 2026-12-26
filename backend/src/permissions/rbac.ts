// Scope is a path, e.g. "state:a/district:b/union:c".
export const ROLES: Record<string, string[]> = {
  CITIZEN: [],
  CHOWKIDAR: ['incident.report'],
  CHAIRMAN: ['union.budget.manage', 'incident.report'],
  DISTRICT_OFFICER: ['district.budget.manage'],
  STATE_HEAD: ['state.configure', 'district.budget.manage', 'union.budget.manage'],
  MEMBER: ['incident.report'],
  POLICE_OFFICER: ['incident.report'],
  MP: [],
  MINISTER: [],
};
export type Role = string;
export type Assignment = { role: Role; scope: string };

export const can = (assignments: Assignment[], action: string, target: string, roles = ROLES) =>
  assignments.some((a) =>
    (roles[a.role] ?? []).includes(action) &&
    (target === a.scope || target.startsWith(a.scope + '/')));
