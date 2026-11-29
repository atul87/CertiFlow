import { apiRequest } from "./client";
import { Organization, OrganizationMember } from "@/types";

export const organizationsApi = {
  list: async (): Promise<Organization[]> => {
    const me = await apiRequest<Organization>("/api/v1/organizations/me");
    return me ? [me] : [];
  },

  get: () => apiRequest<Organization>("/api/v1/organizations/me"),

  getMe: () => apiRequest<Organization>("/api/v1/organizations/me"),

  update: (payload: Partial<Organization>) =>
    apiRequest<Organization>("/api/v1/organizations/me", {
      method: "PATCH",
      body: JSON.stringify({
        name: payload.name,
        website: payload.website,
        description: payload.description,
        contact_email: payload.contact_email,
        domain: payload.domain,
        logo_url: payload.logo_url,
      }),
    }),

  listMembers: () => apiRequest<OrganizationMember[]>("/api/v1/organizations/me/members"),

  switchOrganization: (organizationId: string) =>
    apiRequest<{ organization_id: string }>("/api/v1/organization/switch", {
      method: "POST",
      body: JSON.stringify({ organization_id: organizationId }),
    }),
};
