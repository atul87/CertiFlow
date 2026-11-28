"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { api, orgStorage, tokenStorage, isDemoAuthEnabled } from "@/lib/api-client";

export interface Organization {
  id: string;
  name: string;
  slug: string;
  role?: "owner" | "admin" | "member" | "viewer" | "editor";
  plan?: string;
  logo_url?: string;
  created_at?: string;
}

interface OrganizationContextType {
  organizations: Organization[];
  currentOrganization: Organization | null;
  isLoading: boolean;
  error: string | null;
  switchOrganization: (orgId: string) => Promise<void>;
  refreshOrganizations: () => Promise<void>;
}

const OrganizationContext = createContext<OrganizationContextType | undefined>(undefined);

const DEMO_ORGANIZATIONS: Organization[] = [
  {
    id: "org_default_01",
    name: "Demo Workspace",
    slug: "demo-workspace",
    role: "owner",
    plan: "starter",
  },
];

export function OrganizationProvider({ children }: { children: React.ReactNode }) {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [currentOrganization, setCurrentOrganization] = useState<Organization | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const refreshOrganizations = useCallback(async () => {
    if (isDemoAuthEnabled() && tokenStorage.isDemoMode()) {
      setOrganizations(DEMO_ORGANIZATIONS);
      setCurrentOrganization(DEMO_ORGANIZATIONS[0]);
      orgStorage.setOrgId(DEMO_ORGANIZATIONS[0].id);
      return;
    }

    if (!tokenStorage.isAuthenticated()) {
      setOrganizations([]);
      setCurrentOrganization(null);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      const res = await api.organizations.list();
      const orgList: Organization[] = Array.isArray(res) ? res : res ? [res] : [];
      setOrganizations(orgList);
      const savedId = orgStorage.getOrgId();
      const matching = orgList.find((o) => o.id === savedId) || orgList[0] || null;
      setCurrentOrganization(matching);
      if (matching) {
        orgStorage.setOrgId(matching.id);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load organization details");
      setOrganizations([]);
      setCurrentOrganization(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshOrganizations();
  }, [refreshOrganizations]);

  const switchOrganization = useCallback(
    async (orgId: string) => {
      const selected = organizations.find((o) => o.id === orgId);
      if (!selected) return;
      try {
        if (!tokenStorage.isDemoMode()) {
          await api.organizations.switchOrganization(orgId);
        }
        setCurrentOrganization(selected);
        orgStorage.setOrgId(selected.id);
      } catch (err: any) {
        setError(err?.message || "Failed to switch organization");
      }
    },
    [organizations]
  );

  return (
    <OrganizationContext.Provider
      value={{
        organizations,
        currentOrganization,
        isLoading,
        error,
        switchOrganization,
        refreshOrganizations,
      }}
    >
      {children}
    </OrganizationContext.Provider>
  );
}

export function useOrganization() {
  const context = useContext(OrganizationContext);
  if (!context) {
    throw new Error("useOrganization must be used within an OrganizationProvider");
  }
  return context;
}
