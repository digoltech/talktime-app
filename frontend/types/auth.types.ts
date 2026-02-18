export interface AuthContextType {
  loading: boolean;
  role: string | null;
  userId: string | null;
  storeId: string | null;
  isAuthenticated: boolean;
  accessToken: string | null;
  refreshToken: string | null;
  logout: () => Promise<void>;
  login: (token: string, refreshToken: string, userId: string, role: string, storeId: string) => Promise<void>;
}

export interface JwtPayload {
  exp: number;
  role: string;
  storeId: string;
  userId: string;
}
