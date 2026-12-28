# 22 — Urgent Razorpay Security Remediation Runbook

**Classification:** CONFIDENTIAL — INTERNAL SECURITY REMEDIATION  
**Policy:** **NO secret values are included anywhere in this document.**  
**Status:** Code remediation completed on `academy-v2`; **production secret rotation requires explicit owner execution.**

---

## 1. Incident Summary & Exposure Scope
During the Phase 0 audit of `master`, live Razorpay server credentials were found hardcoded as fallback strings in a shared module imported by client-side React bundles:

| Affected Location | Exposure Type | Status on `master` | Status on `academy-v2` |
|---|---|---|---|
| `src/lib/constants.ts` (`RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) | Hardcoded live fallback strings bundled into client JS & tracked in Git | **EXPOSED (P0)** | **REMOVED** (reads `process.env` only) |
| `apphosting.yaml` (`RAZORPAY_KEY_ID`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`) | Public Key ID (publishable by design; safe to be public, pair rotates with secret) | Configured | Unchanged |
| Git History (`master` commit `308a9ffc` and prior commits) | Secrets remain present in historical Git commits | **PRESENT IN HISTORY** | Treat credentials as **COMPROMISED** |

> **Important:** Even after removing hardcoded fallbacks from `academy-v2`, any credential ever committed to Git or bundled into a public client JS chunk MUST be treated as permanently compromised and rotated immediately.

---

## 2. Production Services Depending on These Credentials
1. **Firebase App Hosting** (`apphosting.yaml` -> Cloud Secret Manager secrets `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET`).
2. **Next.js Payment API Routes:**
   - `POST /api/payment/create-order` (uses `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET` via `src/lib/razorpay.ts`)
   - `POST /api/payment/verify` (HMAC-SHA256 signature verification + `razorpayInstance.payments.fetch`)
   - `POST /api/payment/webhook` (HMAC-SHA256 `x-razorpay-signature` verification)
3. **Razorpay Dashboard Webhook Endpoint:** `https://anjalkaran.in/api/payment/webhook` (event: `payment.captured`).

---

## 3. Safe Zero-Downtime Rotation Procedure (Owner Action)

### Step A — Rotate Razorpay Live API Key & Secret
1. Log in to **Razorpay Live Dashboard** → **Account & Settings** → **API Keys**.
2. Click **Regenerate Live Key** and choose **"Deactivate old key after 24 hours"** (prevents breaking in-flight checkouts during rollout).
3. Record the new Key ID and Key Secret securely in a password manager (never in code or Git).
4. Update Google Cloud Secret Manager for the production Firebase project:
   ```bash
   printf "%s" "<NEW_RAZORPAY_KEY_SECRET>" | gcloud secrets versions add RAZORPAY_KEY_SECRET --data-file=-
   ```
5. Update `RAZORPAY_KEY_ID` and `NEXT_PUBLIC_RAZORPAY_KEY_ID` in `apphosting.yaml` (or Secret Manager) with the new Live Key ID.
6. Deploy a minimal hotfix (removing hardcoded fallbacks from `src/lib/constants.ts`) to production, or deploy with the approved release.
7. Verify a ₹1 live/controlled sanity check or inspect order creation logs, then **immediately revoke the old API key** in Razorpay Dashboard once confirmed healthy.

### Step B — Rotate Razorpay Webhook Secret & Handle In-Flight Retries
1. Generate a new high-entropy 32+ byte random webhook secret (e.g. `openssl rand -hex 32`).
2. Update `RAZORPAY_WEBHOOK_SECRET` in Google Cloud Secret Manager:
   ```bash
   printf "%s" "<NEW_WEBHOOK_SECRET>" | gcloud secrets versions add RAZORPAY_WEBHOOK_SECRET --data-file=-
   ```
3. Immediately update the Webhook Secret in **Razorpay Dashboard → Webhooks → `https://anjalkaran.in/api/payment/webhook`**.
4. **Handling Legitimate Older Webhook Retries:**
   - During the brief cutover window (1–5 minutes), Razorpay may retry a previously queued webhook signed with the old secret.
   - Monitor Razorpay Dashboard → Webhooks → **Delivery Logs** for any HTTP `400 Signature mismatch` entries during the 24 hours post-rotation.
   - For any legitimate captured payment whose webhook failed during cutover, trigger **Resend Webhook** in Razorpay (which re-signs using the new secret) or reconcile via the `payments` ledger and `users/{uid}.proValidUntil`.

---

## 4. Incident Review & Financial Reconciliation Checklist
1. Export Razorpay **Payments** and **Refunds** logs from the date the secret was first committed through rotation completion.
2. Verify no unauthorized refunds, settlements, payout changes, or unexpected API calls occurred in Razorpay Audit Logs.
3. Reconcile captured Razorpay payments against Firestore `users` (`isPro`, `proValidUntil`) and `payments` records.
4. Confirm `.env`, `.env.local`, and `src/lib/serviceAccountKey.json` remain gitignored and are never committed.
5. (Optional post-rotation) Coordinate a Git history purge (`git filter-repo`) only after all collaborators are informed and credentials are already revoked.
