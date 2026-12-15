# Bracket release checklist

This branch builds on `methodicaljon/bracket` PR #1 at `0b35618`. The default branch contained a README. Review the entire branch before merging. Use the Node service at the root of a dedicated HTTPS origin. The original README.txt static-upload instructions predate the backend and local file readers.

## Reproduce the candidate

Use Node 24, Java for Firebase emulators and Chromium for browser checks.

```sh
npm ci
npm run check-secrets
npm run test:emulator
PORT=3000 npm start
# In a second terminal
npm run test:browser
```

The browser check uses synthetic data in isolated Chromium profiles. It exercises the pay calculator, hypothetical changes, sample plan, six dashboard tabs, the four setup screens, phone and desktop widths, offline reload, and PDF/image pay extraction. On a machine with different browser paths set CHROME_BIN. The protected account test uses Chrome or Chromium on Linux.

For a production build, run from the repository root.

```sh
docker build -t bracket:rc .
docker run --rm -p 127.0.0.1:3712:8080 bracket:rc
# In a second terminal
APP_URL=http://127.0.0.1:3712/ npm run test:browser
```

If a managed network uses an additional trusted CA, pass `--secret id=build_ca,src=/etc/ssl/certs/ca-certificates.crt` to docker build with the appropriate trusted bundle. It is mounted only for the npm install step. The launch directory stays outside the runtime image. PDF and English OCR tools are served on demand from the same origin. First use of these readers requires a connection. Manual input remains available offline.

## Staging before public signup

1. Use a separate Firebase staging project and matching public config.js. Keep production data out of staging. Provision Auth and Firestore Native, grant minimum runtime access, configure email/password, authorize the staging domain and deploy reviewed rules explicitly to the intended project. The repository defaults to demo-bracket. Review the startup access-policy write before changing PAID_FEATURES.
2. Deploy the image to a private staging service on Cloud Run with a dedicated runtime identity. Set FIREBASE_PROJECT_ID, FIREBASE_WEB_API_KEY, PUBLIC_BASE_URL and the Stripe sandbox values from README.md. Keep the restricted key and webhook secret in the host's secret manager. Route signed events to /api/stripe/webhook and configure the portal. Allow Stripe access to that route. Check /api/health for admin, API and webhook readiness and verify sandbox mode.
3. Test a new account, duplicate username, password reset, encrypted sync to a second browser, conflicting edits, offline edits, sign-out on a shared device, export, restore and deletion. Verify exactly what password reset does to past encrypted data. Confirm the sample cannot replace a draft. Use only invented financial data.
4. Choose the paid offer explicitly. The current default gates nothing. If charging for sync, validate paid access, lapse and local export for existing users before switching policy. Exercise both currencies, cancellation, failed renewal, refund and webhook replay in Stripe test mode. Confirm what the customer sees after each. Resolve tax collection obligations before live checkout.
5. Have a qualified reviewer check representative 2026 payroll estimates against official federal, state, city and provincial examples, including joint filing and tax credits. Test real iOS Safari and Android Chrome with a screen reader, large type, keyboard and install/offline flow. Check contrast, consent, error recovery and any extracted pay values before relying on them.
6. Publish accurate privacy, terms, subscription, support and deletion information. Explain that local browser storage is accessible on a shared device. Confirm retention and recovery policies and check dependency advisories. Keep income, age, documents, login details and URLs with billing identifiers out of telemetry. Rate-limit sensitive endpoints at the trusted edge.

## Launch and rollback

Tag the tested image digest. Replace staging identifiers and secrets with their approved production equivalents. Test the production domain, rules, billing mode and support path. Invite a small cohort before widening access. Track errors, failed payments and successful second-device restores with aggregate counts. Hold promotion if a payment grants the wrong access, any plan is lost, or totals disagree with reviewed examples.

Keep the previous known-good image and rules. For rollback, route traffic to that revision, restore compatible rules and verify local plans, active entitlements and webhook processing. If a cached shell needs replacement, release the compatible shell under a new worker cache version. Never clear user storage to resolve an update. For a first launch with no previous release, close new checkout and keep the local planner and existing subscriber support available.
