# Production Readiness Remediation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use native task-by-task implementation with a regression test before each production behavior change.

**Goal:** Make the release candidate deployable by enforcing complete production configuration, persisting files through the configured object store, exercising the real stack in CI, and removing browser-readable authentication tokens.

**Architecture:** Adopt the existing S3-compatible provider abstraction behind the active storage service and migrate certificate, report, and ZIP persistence to provider keys. Production configuration is validated identically for API and workers. CI provisions MongoDB, Redis, and the API before Playwright starts the frontend.

**Tech Stack:** FastAPI, MongoDB, Redis, boto3-compatible object storage, Next.js 16, Playwright, GitHub Actions.

## Review Focus

- Production settings must fail before startup if either download-signing or webhook-signing secret is absent.
- An S3 configuration must save, read, and delete using object keys rather than local paths.
- Local storage must remain isolated from path traversal.
- Browser tests must wait for a healthy API before exercising authenticated workflows.
- A session refresh must work using HttpOnly cookies without localStorage JWTs.

### Task 1: Production configuration

- Add regression tests for required production secrets and S3 endpoint naming.
- Pass the required variables to API and worker services; document them in environment templates and deployment instructions.

### Task 2: Object storage integration

- Test provider selection and S3 object operations against a fake client.
- Route asset, certificate, report, and ZIP persistence through storage keys instead of direct filesystem paths.

### Task 3: CI and E2E stack

- Start API in the frontend CI job with explicit test configuration and wait for `/api/v1/health`.
- Configure Playwright to use the same API URL and retain a client-only test project for offline UI checks.

### Task 4: Session and CSP hardening

- Test that authentication relies on cookies and does not persist JWTs in localStorage.
- Replace production `unsafe-inline` script policy with the Next.js nonce/proxy pattern, accepting dynamic rendering as the security trade-off.

### Task 5: Release verification

- Run focused regressions after each task, then static checks, full backend tests with MongoDB/Redis, browser E2E, production build, and Docker/Compose checks in CI or a Docker-capable environment.
