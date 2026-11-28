import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const HOP_BY_HOP_REQUEST_HEADERS = new Set([
  "host",
  "connection",
  "keep-alive",
  "transfer-encoding",
  "te",
  "trailer",
  "upgrade",
  "content-length",
  "accept-encoding",
]);

const HOP_BY_HOP_RESPONSE_HEADERS = new Set([
  "content-encoding",
  "content-length",
  "transfer-encoding",
  "connection",
  "keep-alive",
  "set-cookie",
]);

function getBackendBaseUrl(): string {
  return (
    process.env.BACKEND_API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://127.0.0.1:8000"
  )
    .trim()
    .replace(/\/+$/, "");
}

function buildForwardHeaders(request: NextRequest): Headers {
  const forwarded = new Headers();
  request.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_REQUEST_HEADERS.has(key.toLowerCase())) {
      forwarded.set(key, value);
    }
  });
  return forwarded;
}

function appendSetCookies(source: Headers, target: Headers): void {
  const getSetCookie = (source as unknown as { getSetCookie?: () => string[] }).getSetCookie;
  const cookies = typeof getSetCookie === "function" ? getSetCookie.call(source) : [];

  if (cookies.length > 0) {
    for (const cookie of cookies) {
      // Strip any Domain attribute so the cookie binds to the frontend origin as a first-party cookie.
      const hostBound = cookie.replace(/;\s*Domain=[^;]+/gi, "");
      target.append("set-cookie", hostBound);
    }
    return;
  }

  const single = source.get("set-cookie");
  if (single) {
    target.append("set-cookie", single.replace(/;\s*Domain=[^;]+/gi, ""));
  }
}

function buildResponseHeaders(upstream: Response, backendBase: string): Headers {
  const headers = new Headers();
  upstream.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (HOP_BY_HOP_RESPONSE_HEADERS.has(lower)) return;
    if (lower === "location" && value.startsWith(backendBase)) {
      headers.set("location", value.slice(backendBase.length) || "/");
      return;
    }
    headers.set(key, value);
  });
  appendSetCookies(upstream.headers, headers);
  return headers;
}

/**
 * Same-origin BFF proxy for /api/v1/* requests when the frontend and backend live
 * on different sites (e.g., Vercel <-> Render), keeping HttpOnly session and CSRF
 * cookies strictly first-party.
 */
async function proxyApiRequest(request: NextRequest): Promise<NextResponse> {
  const backendBase = getBackendBaseUrl();
  try {
    if (new URL(backendBase).origin === request.nextUrl.origin) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: {
            code: "PROXY_LOOP_PREVENTED",
            message: "Backend upstream origin matches proxy origin.",
          },
        },
        { status: 500 }
      );
    }
  } catch {
    return NextResponse.json(
      {
        success: false,
        data: null,
        error: {
          code: "INVALID_BACKEND_URL",
          message: "Configured backend URL is invalid.",
        },
      },
      { status: 500 }
    );
  }

  const targetUrl = `${backendBase}${request.nextUrl.pathname}${request.nextUrl.search}`;
  const method = request.method.toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD" && request.body !== null;

  let bodyBuffer: ArrayBuffer | undefined;
  if (hasBody) {
    bodyBuffer = await request.arrayBuffer();
  }

  try {
    const upstream = await fetch(targetUrl, {
      method,
      headers: buildForwardHeaders(request),
      body: bodyBuffer && bodyBuffer.byteLength > 0 ? bodyBuffer : undefined,
      redirect: "manual",
      cache: "no-store",
    });

    const responseHeaders = buildResponseHeaders(upstream, backendBase);
    const omitBody =
      method === "HEAD" || upstream.status === 204 || upstream.status === 304;

    return new NextResponse(omitBody ? null : upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to reach backend service";
    return NextResponse.json(
      {
        success: false,
        data: null,
        error: {
          code: "BACKEND_UNAVAILABLE",
          message,
        },
      },
      { status: 502 }
    );
  }
}

export const GET = proxyApiRequest;
export const POST = proxyApiRequest;
export const PUT = proxyApiRequest;
export const PATCH = proxyApiRequest;
export const DELETE = proxyApiRequest;
export const OPTIONS = proxyApiRequest;
export const HEAD = proxyApiRequest;
