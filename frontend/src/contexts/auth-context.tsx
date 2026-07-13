'use client';

import React, { createContext, useContext, useReducer, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from '@/i18n/navigation';
import { toast } from 'sonner';
import { authService } from '@/services/auth-service';
import { UserRole } from '@seva-sanvad/shared';
import {
  extractAuthUserPayload,
  normalizeAuthTokens,
  type NormalizedAuthUser,
} from '@/lib/auth-utils';

// Types
interface User {
  id: string;
  username: string;
  email: string;
  mobile: string;
  name: string;
  role: UserRole;
  district_id?: string | undefined;
  taluka_id?: string | undefined;
  assk_center_id?: string | undefined;
  is_active: boolean;
  email_verified: boolean;
  mobile_verified: boolean;
}

type AuthUserPayload = NormalizedAuthUser;

function mapToAuthUser(user: AuthUserPayload): User {
  return user;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  permissions: string[];
}

type AuthAction = 
  | { type: 'AUTH_START' }
  | { type: 'AUTH_SUCCESS'; payload: { user: User; permissions: string[] } }
  | { type: 'AUTH_ERROR'; payload: string }
  | { type: 'AUTH_LOGOUT' }
  | { type: 'AUTH_RESET_ERROR' }
  | { type: 'UPDATE_USER'; payload: Partial<User> };

interface AuthContextType extends AuthState {
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<boolean>;
  updateProfile: (data: Partial<User>) => Promise<boolean>;
  hasPermission: (permission: string) => boolean;
  hasRole: (role: UserRole | UserRole[]) => boolean;
  canAccessResource: (resourceGeography?: {
    district_id?: string;
    taluka_id?: string;
    assk_center_id?: string;
  }) => boolean;
  clearError: () => void;
}

// Initial state
const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  isLoading: true,
  error: null,
  permissions: [],
};

// Reducer
function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case 'AUTH_START':
      return {
        ...state,
        isLoading: true,
        error: null,
      };
    
    case 'AUTH_SUCCESS':
      return {
        ...state,
        user: action.payload.user,
        permissions: action.payload.permissions,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      };
    
    case 'AUTH_ERROR':
      return {
        ...state,
        user: null,
        permissions: [],
        isAuthenticated: false,
        isLoading: false,
        error: action.payload,
      };
    
    case 'AUTH_LOGOUT':
      return {
        ...initialState,
        isLoading: false,
      };
    
    case 'AUTH_RESET_ERROR':
      return {
        ...state,
        error: null,
      };
    
    case 'UPDATE_USER':
      if (!state.user) return state;
      
      return {
        ...state,
        user: {
          ...state.user,
          ...action.payload,
        },
      };
    
    default:
      return state;
  }
}

// Create context
const AuthContext = createContext<AuthContextType | null>(null);

// Hook to use auth context
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

// Auth provider component
interface AuthProviderProps {
  children: React.ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [state, dispatch] = useReducer(authReducer, initialState);
  const router = useRouter();

  // Initialize auth on mount
  useEffect(() => {
    initializeAuth();
  }, []);

  // Initialize authentication
  const initializeAuth = useCallback(async () => {
    try {
      dispatch({ type: 'AUTH_START' });
      
      const token = localStorage.getItem('access_token');
      if (!token) {
        dispatch({ type: 'AUTH_LOGOUT' });
        return;
      }

      // Validate token and get user info
      const response = await authService.validateToken();
      
      if (response.success && response.data) {
        const validateData = extractAuthUserPayload(response.data);

        if (!validateData) {
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
          dispatch({ type: 'AUTH_LOGOUT' });
          return;
        }

        dispatch({
          type: 'AUTH_SUCCESS',
          payload: {
            user: mapToAuthUser(validateData.user),
            permissions: validateData.permissions ?? [],
          },
        });
      } else {
        // Token is invalid, clear it
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        dispatch({ type: 'AUTH_LOGOUT' });
      }
    } catch (error) {
      console.error('Auth initialization failed:', error);
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      dispatch({ type: 'AUTH_LOGOUT' });
    }
  }, []);

  // Login function
  const login = useCallback(async (username: string, password: string): Promise<boolean> => {
    try {
      dispatch({ type: 'AUTH_START' });
      
      const response = await authService.login(username, password);
      
      if (response.success && response.data) {
        const tokens = normalizeAuthTokens(response.data as unknown as Record<string, unknown>);
        if (!tokens) {
          dispatch({ type: 'AUTH_ERROR', payload: 'Invalid login response' });
          toast.error('Invalid login response');
          return false;
        }

        localStorage.setItem('access_token', tokens.access_token);
        if (tokens.refresh_token) {
          localStorage.setItem('refresh_token', tokens.refresh_token);
        }
        
        dispatch({
          type: 'AUTH_SUCCESS',
          payload: {
            user: mapToAuthUser(tokens.user),
            permissions: [],
          },
        });
        
        toast.success('Login successful');
        return true;
      } else {
        const errorMessage = !response.success
          ? response.error?.message || 'Login failed'
          : 'Login failed';
        dispatch({
          type: 'AUTH_ERROR',
          payload: errorMessage,
        });
        toast.error(errorMessage);
        return false;
      }
    } catch (error: any) {
      const errorMessage = error.response?.data?.error?.message || 'Network error occurred';
      dispatch({
        type: 'AUTH_ERROR',
        payload: errorMessage,
      });
      toast.error(errorMessage);
      return false;
    }
  }, []);

  // Logout function
  const logout = useCallback(async () => {
    try {
      // Call logout API to invalidate token on server
      await authService.logout();
    } catch (error) {
      console.error('Logout API failed:', error);
    } finally {
      // Clear local storage regardless of API call result
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      
      dispatch({ type: 'AUTH_LOGOUT' });
      
      toast.success('Logged out successfully');
      router.push('/auth/login');
    }
  }, [router]);

  // Refresh authentication
  const refreshAuth = useCallback(async (): Promise<boolean> => {
    try {
      const refreshToken = localStorage.getItem('refresh_token');
      if (!refreshToken) {
        dispatch({ type: 'AUTH_LOGOUT' });
        return false;
      }

      const response = await authService.refreshToken(refreshToken);
      
      if (response.success && response.data) {
        const tokens = normalizeAuthTokens(response.data as unknown as Record<string, unknown>);
        if (!tokens?.access_token) {
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
          dispatch({ type: 'AUTH_LOGOUT' });
          return false;
        }

        localStorage.setItem('access_token', tokens.access_token);
        
        const userResponse = await authService.validateToken();
        if (userResponse.success) {
          const validateData = extractAuthUserPayload(userResponse.data);
          if (validateData) {
            dispatch({
              type: 'AUTH_SUCCESS',
              payload: {
                user: mapToAuthUser(validateData.user),
                permissions: validateData.permissions || [],
              },
            });
          }
        }
        
        return true;
      } else {
        // Refresh failed, logout user
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        dispatch({ type: 'AUTH_LOGOUT' });
        return false;
      }
    } catch (error) {
      console.error('Token refresh failed:', error);
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      dispatch({ type: 'AUTH_LOGOUT' });
      return false;
    }
  }, []);

  // Update user profile
  const updateProfile = useCallback(async (data: Partial<User>): Promise<boolean> => {
    try {
      const response = await authService.updateProfile(data);
      
      if (response.success) {
        dispatch({
          type: 'UPDATE_USER',
          payload: response.data,
        });
        toast.success('Profile updated successfully');
        return true;
      } else {
        toast.error(response.error?.message || 'Profile update failed');
        return false;
      }
    } catch (error: any) {
      const errorMessage = error.response?.data?.error?.message || 'Network error occurred';
      toast.error(errorMessage);
      return false;
    }
  }, []);

  // Check if user has specific permission
  const hasPermission = useCallback((permission: string): boolean => {
    if (!state.isAuthenticated || !state.permissions) return false;
    
    // Admin has all permissions
    if (state.permissions.includes('*:*')) return true;
    
    // Check exact permission
    if (state.permissions.includes(permission)) return true;
    
    // Check wildcard permissions
    const [resource, action] = permission.split(':');
    const wildcardPermission = `${resource}:*`;
    
    return state.permissions.includes(wildcardPermission);
  }, [state.isAuthenticated, state.permissions]);

  // Check if user has specific role(s)
  const hasRole = useCallback((roles: UserRole | UserRole[]): boolean => {
    if (!state.user) return false;
    
    const roleArray = Array.isArray(roles) ? roles : [roles];
    return roleArray.includes(state.user.role);
  }, [state.user]);

  // Check if user can access resource based on geography
  const canAccessResource = useCallback((resourceGeography?: {
    district_id?: string;
    taluka_id?: string;
    assk_center_id?: string;
  }): boolean => {
    if (!state.user) return false;
    
    // Admin can access everything
    if (state.user.role === UserRole.ADMIN) return true;
    
    // If no resource geography specified, allow access
    if (!resourceGeography) return true;
    
    // District level roles
    if ([UserRole.COLLECTOR, UserRole.DY_COLLECTOR, UserRole.SDO].includes(state.user.role)) {
      return state.user.district_id === resourceGeography.district_id;
    }
    
    // Taluka level role
    if (state.user.role === UserRole.TAHSILDAR) {
      return state.user.taluka_id === resourceGeography.taluka_id;
    }
    
    // Center level role
    if (state.user.role === UserRole.VLE) {
      return state.user.assk_center_id === resourceGeography.assk_center_id;
    }

    // No other authenticated roles exist (citizens have no login)
    return false;
  }, [state.user]);

  // Clear error
  const clearError = useCallback(() => {
    dispatch({ type: 'AUTH_RESET_ERROR' });
  }, []);

  // Context value
  const contextValue = useMemo<AuthContextType>(
    () => ({
      ...state,
      login,
      logout,
      refreshAuth,
      updateProfile,
      hasPermission,
      hasRole,
      canAccessResource,
      clearError,
    }),
    [
      state,
      login,
      logout,
      refreshAuth,
      updateProfile,
      hasPermission,
      hasRole,
      canAccessResource,
      clearError,
    ]
  );

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}