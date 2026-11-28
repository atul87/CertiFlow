# CertiFlow production release checklist

Deploy only an immutable, reviewed commit. Do not deploy a working tree or a
branch name that can move after approval.

1. Create a release branch and ensure `git status --short` is empty apart from
   the reviewed release changes.
2. Run the CI workflow and require every job to pass: backend tests, frontend
   build and full-stack E2E, and all Docker image builds.
3. Populate the deployment platform's secrets from the production environment
   template. `JWT_SECRET_KEY`, `ENCRYPTION_KEY`, `SIGNED_URL_SECRET`, and
   `WEBHOOK_SIGNING_SECRET` must be unique random values. Never commit them.
4. Set `STORAGE_TYPE=s3` and verify a non-development object-store endpoint,
   bucket, credentials, and lifecycle policy. If UI and API use sibling
   subdomains, set `COOKIE_DOMAIN` to the parent domain (for example
   `.yourdomain.com`).
5. Deploy the exact commit SHA to staging and execute the golden path: register,
   sign in, upload a template asset, issue a certificate, download its PDF,
   create/download an issuance ZIP, verify the public page, send a test email,
   and process a payment webhook.
6. Demonstrate a restore into an isolated database from the current backup and
   verify a known certificate and asset afterwards.
7. Commit the release, obtain code review, and create an annotated immutable
   tag such as `v1.0.0` pointing to that commit. Promote that SHA—not `main`—to
   production.

Record the commit SHA, image digests, staging evidence, backup-restore
evidence, and approver in the release ticket before production promotion.
