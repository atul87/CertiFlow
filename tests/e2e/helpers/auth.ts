import { APIRequestContext, Page, expect } from "@playwright/test";

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export interface SeededSession {
  accessToken: string;
  refreshToken: string;
  orgId: string;
  user: { id: string; email: string; name: string };
  template?: { id: string; name: string; current_version_id: string };
  certificate?: {
    id: string;
    certificate_number: string;
    verification_code: string;
    recipient_name: string;
    sha256?: string;
  };
}

export async function createLiveSession(
  request: APIRequestContext,
  options?: {
    createTemplate?: boolean;
    createCertificate?: boolean;
    recipientName?: string;
    programName?: string;
  }
): Promise<SeededSession> {
  const unique = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const email = `e2e_${unique}@certiflow.io`;
  const password = "E2ePassword2026!";
  const orgName = `E2E Org ${unique}`;

  const regResp = await request.post(`${API_URL}/api/v1/auth/register`, {
    data: {
      name: "E2E Tester",
      email,
      password,
      organization_name: orgName,
    },
  });
  expect(regResp.ok(), `Register failed: ${regResp.status()} ${await regResp.text()}`).toBeTruthy();
  const regJson = await regResp.json();
  const regData = regJson.data;

  const accessToken: string = regData.access_token;
  const refreshToken: string = regData.refresh_token;
  const orgId: string = regData.organization.id;
  const user = regData.user;

  const headers = {
    Authorization: `Bearer ${accessToken}`,
    "X-Organization-Id": orgId,
  };

  let template: SeededSession["template"];
  let certificate: SeededSession["certificate"];

  if (options?.createTemplate || options?.createCertificate) {
    const tmplResp = await request.post(`${API_URL}/api/v1/templates`, {
      headers,
      data: {
        name: `E2E Honors Template ${unique}`,
        description: "Automated E2E verification template",
      },
    });
    expect(tmplResp.ok(), `Create template failed: ${tmplResp.status()} ${await tmplResp.text()}`).toBeTruthy();
    const tmplJson = await tmplResp.json();
    const tData = tmplJson.data;

    const pubResp = await request.post(`${API_URL}/api/v1/templates/${tData.id}/publish`, {
      headers,
    });
    expect(pubResp.ok(), `Publish template failed: ${pubResp.status()} ${await pubResp.text()}`).toBeTruthy();

    template = {
      id: tData.id,
      name: tData.name,
      current_version_id: tData.current_version_id,
    };

    if (options?.createCertificate && template.current_version_id) {
      const recipientName = options.recipientName || "E2E Verified Recipient";
      const programName = options.programName || "Production Verification Mastery";
      const certResp = await request.post(`${API_URL}/api/v1/certificates/generate`, {
        headers,
        data: {
          template_version_id: template.current_version_id,
          data: {
            recipient_name: recipientName,
            email: `recipient_${unique}@example.com`,
            program_name: programName,
            issue_date: "2026-11-28",
          },
        },
      });
      expect(certResp.ok(), `Generate cert failed: ${certResp.status()} ${await certResp.text()}`).toBeTruthy();
      const certJson = await certResp.json();
      const cData = certJson.data;
      certificate = {
        id: cData.id,
        certificate_number: cData.certificate_number,
        verification_code: cData.verification_code,
        recipient_name: recipientName,
        sha256: cData.file?.sha256,
      };
    }
  }

  return {
    accessToken,
    refreshToken,
    orgId,
    user,
    template,
    certificate,
  };
}

export async function injectLiveSession(page: Page, session: SeededSession): Promise<void> {
  const csrfToken = `e2e-csrf-${session.user.id}`;
  // Mirror production: browser sessions use HttpOnly cookies, never tokens in
  // localStorage. Ports do not scope cookies, so this works with the local UI
  // and API running on the same 127.0.0.1 host.
  await page.context().addCookies([
    {
      name: "certiflow_access_token",
      value: session.accessToken,
      url: API_URL,
      httpOnly: true,
      sameSite: "Lax",
    },
    {
      name: "certiflow_refresh_token",
      value: session.refreshToken,
      url: `${API_URL}/api/v1/auth/refresh`,
      httpOnly: true,
      sameSite: "Lax",
    },
    {
      name: "certiflow_csrf_token",
      value: csrfToken,
      url: API_URL,
      sameSite: "Lax",
    },
  ]);
  await page.addInitScript(
    ({ orgId }) => {
      localStorage.setItem("certiflow_org_id", orgId);
      localStorage.removeItem("certiflow_demo_mode");
    },
    {
      orgId: session.orgId,
    }
  );
}
