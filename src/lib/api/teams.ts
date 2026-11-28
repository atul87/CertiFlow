import { apiRequest } from "./client";
import { Member, Invitation, Role, MemberRole } from "@/types";

export const teamsApi = {
  listMembers: async (): Promise<Member[]> => {
    const res = await apiRequest<any>("/api/v1/organization/members");
    const items = res?.items || (Array.isArray(res) ? res : []);
    return items.map((m: any) => ({
      id: m.id,
      user_id: m.user_id,
      name: m.name || m.user?.name || "Member",
      email: m.email || m.user?.email || "",
      role: m.role as MemberRole,
      joined_at: m.joined_at || m.created_at,
      last_active: m.last_active || m.created_at,
    }));
  },

  updateMemberRole: (memberId: string, role: MemberRole) =>
    apiRequest<Member>(`/api/v1/organization/members/${encodeURIComponent(memberId)}`, {
      method: "PATCH",
      body: JSON.stringify({ role }),
    }),

  removeMember: (memberId: string) =>
    apiRequest(`/api/v1/organization/members/${encodeURIComponent(memberId)}`, {
      method: "DELETE",
    }),

  listInvitations: async (): Promise<Invitation[]> => {
    const res = await apiRequest<any>("/api/v1/organization/invitations");
    const items = res?.items || (Array.isArray(res) ? res : []);
    return items.map((inv: any) => ({
      id: inv.id,
      email: inv.email,
      role: inv.role as MemberRole,
      status: inv.status,
      invited_at: inv.invited_at || inv.created_at,
      expires_at: inv.expires_at,
    }));
  },

  inviteMember: (
    emailOrPayload: string | { email: string; role: MemberRole },
    maybeRole?: MemberRole
  ) => {
    const payload =
      typeof emailOrPayload === "string"
        ? { email: emailOrPayload, role: maybeRole || "member" }
        : emailOrPayload;

    return apiRequest<Invitation>("/api/v1/organization/invitations", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  cancelInvite: (invitationId: string) =>
    apiRequest(`/api/v1/organization/invitations/${encodeURIComponent(invitationId)}`, {
      method: "DELETE",
    }),

  resendInvite: (invitationId: string) =>
    apiRequest(`/api/v1/organization/invitations/${encodeURIComponent(invitationId)}/resend`, {
      method: "POST",
    }),

  transferOwnership: (newOwnerUserId: string) =>
    apiRequest("/api/v1/organization/transfer-ownership", {
      method: "POST",
      body: JSON.stringify({ new_owner_user_id: newOwnerUserId }),
    }),

  listRoles: async (): Promise<Role[]> => {
    const res = await apiRequest<any>("/api/v1/roles");
    return res?.items || (Array.isArray(res) ? res : []);
  },
};
