/**
 * CertiFlow Base HTTP Client
 * Manages authorization tokens, organization context headers, CSRF protection, and error handling.
 */

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "0.0.0.0"]);

/**
 * Determine whether the configured backend API URL is cross-site relative to
 * the browser's current hostname. Cross-site browser deployments route through
 * the same-origin /api/v1 Next.js proxy so HttpOnly & CSRF cookies stay first-party.
 */
export function isCrossSiteApi(targetBaseUrl: string, currentHostname: string): boolean {
  if (!targetBaseUrl || !currentHostname) return false;
  try {
    const apiHost = new URL(targetBaseUrl).hostname;
    if (LOCAL_HOSTNAMES.has(apiHost) && LOCAL_HOSTNAMES.has(currentHostname)) {
      return false;
    }
    return apiHost !== currentHostname;
  } catch {
    return false;
  }
}

/**
 * Resolve the base URL used by browser requests. Returns empty string on
 * cross-site origins so requests use the same-origin /api/v1 proxy.
 */
export function getClientApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    if (isCrossSiteApi(API_BASE_URL, window.location.hostname)) {
      return "";
    }
  }
  return API_BASE_URL;
}

let backendWarmed = false;

/**
 * Best-effort non-blocking ping to wake sleeping free-tier backend instances
 * while the user views auth or verification screens.
 */
export function warmBackend(): void {
  if (typeof window === "undefined" || backendWarmed) return;
  if (!isCrossSiteApi(API_BASE_URL, window.location.hostname)) return;
  backendWarmed = true;
  fetch(`${API_BASE_URL}/health`, { mode: "cors", cache: "no-store" }).catch(() => {
    backendWarmed = false;
  });
}

export const isDemoAuthEnabled = (): boolean =>
  process.env.NEXT_PUBLIC_ALLOW_DEMO_AUTH === "true";

export interface ApiEnvelope<T = any> {
  success: boolean;
  data: T;
  error: {
    code: string;
    message: string;
    details?: any;
  } | null;
  request_id?: string;
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    has_next?: boolean;
  };
}

export class ApiError extends Error {
  code: string;
  status: number;
  details?: any;

  constructor(message: string, code = "API_ERROR", status = 500, details?: any) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function getCsrfToken(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp("(?:^|;\\s*)certiflow_csrf_token=([^;]*)"));
  return match ? decodeURIComponent(match[1]) : null;
}

export const tokenStorage = {
  clearTokens: () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("certiflow_demo_mode");
    }
  },
  isDemoMode: (): boolean => {
    if (typeof window === "undefined" || !isDemoAuthEnabled()) return false;
    return localStorage.getItem("certiflow_demo_mode") === "true";
  },
  setDemoMode: (enabled: boolean) => {
    if (typeof window === "undefined") return;
    if (enabled && isDemoAuthEnabled()) {
      localStorage.setItem("certiflow_demo_mode", "true");
    } else {
      localStorage.removeItem("certiflow_demo_mode");
    }
  },
  isAuthenticated: (): boolean => {
    return (
      tokenStorage.isDemoMode() ||
      (typeof document !== "undefined" && Boolean(getCsrfToken()))
    );
  },
};

export const orgStorage = {
  getOrgId: (): string | null => {
    if (typeof window === "undefined") return null;
    return localStorage.getItem("certiflow_org_id");
  },
  setOrgId: (orgId: string) => {
    if (typeof window === "undefined") return;
    localStorage.setItem("certiflow_org_id", orgId);
  },
  clearOrgId: () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("certiflow_org_id");
    }
  },
};

let refreshPromise: Promise<boolean> | null = null;

async function tryRefreshToken(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const csrf = getCsrfToken();
      if (csrf) {
        headers["X-CSRF-Token"] = csrf;
      }
      const res = await fetch(`${getClientApiBaseUrl()}/api/v1/auth/refresh`, {
        method: "POST",
        headers,
        credentials: "include",
      });

      if (!res.ok) {
        tokenStorage.clearTokens();
        return false;
      }

      return true;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const baseUrl = getClientApiBaseUrl();
  const url = `${baseUrl}${endpoint.startsWith("/") ? "" : "/"}${endpoint}`;
  const headers = new Headers(options.headers || {});
  const method = (options.method || "GET").toUpperCase();

  const orgId = orgStorage.getOrgId();
  if (orgId && !headers.has("X-Organization-Id")) {
    headers.set("X-Organization-Id", orgId);
  }

  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const csrf = getCsrfToken();
    if (csrf && !headers.has("X-CSRF-Token")) {
      headers.set("X-CSRF-Token", csrf);
    }
  }

  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  try {
    const response = await fetch(url, {
      ...options,
      credentials: options.credentials || "include",
      headers,
    });

    if (
      response.status === 401 &&
      !endpoint.includes("/auth/login") &&
      !endpoint.includes("/auth/refresh") &&
      !endpoint.includes("/auth/logout")
    ) {
      const refreshed = await tryRefreshToken();
      if (refreshed) {
        const csrf = getCsrfToken();
        if (csrf && ["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
          headers.set("X-CSRF-Token", csrf);
        }
        const retryResponse = await fetch(url, {
          ...options,
          credentials: options.credentials || "include",
          headers,
        });
        return handleResponse<T>(retryResponse);
      }
    }

    return handleResponse<T>(response);
  } catch (err: any) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(
      err.message || "Failed to communicate with backend server",
      "NETWORK_ERROR",
      0
    );
  }
}

async function handleResponse<T>(response: Response): Promise<T> {
  let json: any = null;
  const contentType = response.headers.get("content-type");

  if (contentType && contentType.includes("application/json")) {
    json = await response.json();
  }

  if (!response.ok) {
    const message =
      json?.error?.message ||
      json?.detail ||
      json?.message ||
      `HTTP Error ${response.status}: ${response.statusText}`;
    const code = json?.error?.code || `HTTP_${response.status}`;
    const details = json?.error?.details || json;
    throw new ApiError(message, code, response.status, details);
  }

  if (json && typeof json === "object" && "success" in json && "data" in json) {
    return json.data as T;
  }

  return (json !== null ? json : (response as any)) as T;
}
