# Known limitations and production handoff

- The processor's default mode returns synthetic inspection metadata and a rendition plan; it does not run ffmpeg against actual source bytes. The upload endpoint does write bounded file data to a mounted local volume.
- The seeded catalog uses poster/backdrop images for UI presentation. Demo media records point to synthetic storage keys, not actual video files, so they are not falsely advertised as playable streams.
- A real CDN/object-store provider, webhook-verified payment sandbox, and email delivery provider need credentials/configuration before production activation. The included subscription flow is labelled sandbox and never takes payment.
- BullMQ queue configuration and job APIs are included; the API and dedicated worker are separately deployable. The deployment manifest defines a separate Render worker using the same container build.
- Branch protection, custom domains, backup policy, external monitoring, and deploy secrets are owner-level dashboard settings and must be completed after service creation.
- Automated database integration and browser E2E tests need a live Postgres/Redis test environment and installed browser binaries; the CI workflow currently gates TypeScript builds, API unit tests, Python tests and frontend compilation.

- The FastAPI processor returns a deterministic metadata/rendition-plan demonstration; it does not invoke FFmpeg or produce HLS/DASH segments.
- The processor upload endpoint uses a local container volume in Docker Compose. A deployed ephemeral filesystem is not durable media storage; use a private object-storage bucket and signed upload/download URLs before production use.
- Seeded READY catalog assets intentionally support the entitlement/session demo but do not contain playable video bytes. The player explains this instead of presenting a fake video stream.
- Subscription checkout is an internal sandbox state transition, not a payment provider integration. No card details are collected and no payment is taken.
- Email notification and CDN integrations are represented at the service boundary and documented as integration work; no outbound mail vendor or public CDN account is configured.
- Auth access tokens are held in browser localStorage for the assessment demo. A production deployment should migrate to secure HttpOnly same-site cookies and add CSRF protections.
