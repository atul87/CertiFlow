import { apiRequest, tokenStorage, orgStorage } from "./client";
import { User, AuthTokens, LoginCredentials, RegisterData } from "@/types";

export const authApi = {
  login: async (credentials: LoginCredentials) => {
    const data = await apiRequest<any>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    });
    tokenStorage.setDemoMode(false);
    if (data?.organization?.id) {
      orgStorage.setOrgId(data.organization.id);
    }
    return data as AuthTokens;
  },

  register: async (payload: RegisterData) => {
    const data = await apiRequest<any>("/api/v1/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    tokenStorage.setDemoMode(false);
    if (data?.organization?.id) {
      orgStorage.setOrgId(data.organization.id);
    }
    return data as AuthTokens;
  },

  demoSession: async () => {
    const data = await apiRequest<any>("/api/v1/auth/demo-session", {
      method: "POST",
    });
    if (data?.organization?.id) {
      orgStorage.setOrgId(data.organization.id);
    }
    return data as AuthTokens;
  },

  logout: async () => {
    try {
      await apiRequest("/api/v1/auth/logout", {
        method: "POST",
      });
    } finally {
      tokenStorage.clearTokens();
      orgStorage.clearOrgId();
    }
  },

  me: () => apiRequest<{ user: User; organization: any; role: string }>("/api/v1/auth/me"),

  updateProfile: (payload: {
    name?: string;
    phone?: string;
    location?: string;
    bio?: string;
    avatar_url?: string;
  }) =>
    apiRequest<User>("/api/v1/auth/me", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  changePassword: (payload: { current_password: string; new_password: string }) =>
    apiRequest<{ message: string }>("/api/v1/auth/change-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listSessions: () =>
    apiRequest<Array<{ id: string; ip_address?: string; user_agent?: string; created_at: string; expires_at: string }>>(
      "/api/v1/auth/sessions"
    ),

  revokeSession: (sessionId: string) =>
    apiRequest<{ revoked: boolean }>(`/api/v1/auth/sessions/${encodeURIComponent(sessionId)}`, {
      method: "DELETE",
    }),

  revokeOtherSessions: () =>
    apiRequest<{ revoked_count: number }>("/api/v1/auth/sessions/revoke-others", {
      method: "POST",
    }),

  forgotPassword: (email: string) =>
    apiRequest<{ message: string; reset_token?: string | null }>("/api/v1/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  resetPassword: (
    tokenOrPayload: string | { token: string; password?: string; new_password?: string },
    maybePassword?: string
  ) => {
    const body =
      typeof tokenOrPayload === "string"
        ? { token: tokenOrPayload, new_password: maybePassword || "" }
        : {
            token: tokenOrPayload.token,
            new_password: tokenOrPayload.new_password || tokenOrPayload.password || "",
          };

    return apiRequest<{ message: string }>("/api/v1/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },
};
