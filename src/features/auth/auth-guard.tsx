"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import { api, tokenStorage, orgStorage, isDemoAuthEnabled, warmBackend } from "@/lib/api-client";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role?: string;
  avatar_url?: string;
  organization_id?: string;
}

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const router = useRouter();
  const pathname = usePathname();

  const isAuthRoute =
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname.startsWith("/forgot-password") ||
    pathname.startsWith("/reset-password");
  const isAppRoute = pathname.startsWith("/app");

  const refreshUser = useCallback(async () => {
    if (isDemoAuthEnabled() && tokenStorage.isDemoMode()) {
      setUser({
        id: "usr_demo_01",
        email: "demo@certiflow.io",
        name: "Demo Administrator",
        role: "owner",
      });
      setIsLoading(false);
      return;
    }

    // Avoid firing unauthenticated /auth/me probes on public marketing/verify routes
    // unless a token or session indicator exists.
    if (!isAppRoute && !isAuthRoute && !tokenStorage.isAuthenticated()) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const resp = await api.auth.me();
      const u = (resp as any)?.user || resp;
      const org = (resp as any)?.organization;
      if (org?.id) {
        orgStorage.setOrgId(org.id);
      }
      setUser(u);
    } catch {
      tokenStorage.clearTokens();
      orgStorage.clearOrgId();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, [isAppRoute, isAuthRoute]);

  useEffect(() => {
    warmBackend();
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    if (isLoading) return;

    const authenticated = Boolean(user) || (isDemoAuthEnabled() && tokenStorage.isDemoMode());

    if (isAppRoute && !authenticated) {
      router.push(`/login?redirect=${encodeURIComponent(pathname)}`);
    } else if (isAuthRoute && authenticated) {
      router.push("/app");
    }
  }, [isLoading, user, pathname, isAppRoute, isAuthRoute, router]);

  const logout = async () => {
    try {
      await api.auth.logout();
    } catch {
      // ignore network errors during client cleanup
    } finally {
      tokenStorage.clearTokens();
      orgStorage.clearOrgId();
      setUser(null);
      router.push("/login");
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user) || tokenStorage.isAuthenticated(),
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
