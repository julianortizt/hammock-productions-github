export interface AuthenticatedUser {
  userId: string;
  orgId: string;
  email: string;
  fullName: string;
  roles: string[];
  permissions: string[];
  artistIds: string[];
  orgWide: boolean;
  isSuperadmin: boolean;
}

export interface JwtPayload {
  sub: string;
  orgId: string;
  email: string;
  iat?: number;
  exp?: number;
}
