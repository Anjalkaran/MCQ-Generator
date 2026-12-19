# 29 — Owner Review Guide (Isolated Staging)

**Branch:** `academy-v2`  
**Safety Guarantee:** `master` and live production (`anjalkaran.in` / `quizwiz-be479`) have NOT been modified or deployed.

---

## 1. Launching the Isolated Staging Environment Locally
Zero production Firebase or live Razorpay services are contacted when running in staging emulator mode:

```powershell
# Terminal 1 — Start Isolated Firebase Emulators (Auth, Firestore, Storage, UI)
npx firebase emulators:start --config firebase.staging.json --project demo-anjalkaran-staging --only auth,firestore,storage

# Terminal 2 — Seed all 12 synthetic staging accounts & fixtures
$env:FIRESTORE_EMULATOR_HOST='127.0.0.1:8080'
$env:FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099'
npx tsx scripts/seed-staging-emulator.ts

# Terminal 3 — Start Staging Web App (noindex, emulator-bound)
$env:NEXT_PUBLIC_APP_ENV='staging'
$env:NEXT_PUBLIC_USE_FIREBASE_EMULATOR='true'
$env:FIRESTORE_EMULATOR_HOST='127.0.0.1:8080'
$env:FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099'
$env:RAZORPAY_WEBHOOK_SECRET='staging_webhook_test_secret_v2'
npx next start -p 9002
```

- **Staging Website URL:** `http://localhost:9002`
- **Firebase Emulator UI:** `http://127.0.0.1:4000`
- **Synthetic Credentials:** Automatically generated into gitignored `.staging-credentials.local` (never committed to Git).

---

## 2. Recommended Owner Review Walkthrough (10 Minutes)
1. **Mobile Homepage (`360×800`):** Toggle `EN`, `தமிழ்`, and `हिन्दी` in the header; verify `"Watch Free Class"` and `"Explore Courses"`.
2. **MTS Pro Student (`mts.pro@staging.anjalkaran.local`):**
   - Inspect Dashboard (`Examination: MTS` vs `Membership: Pro`, Today's Study Plan, Daily 15-Min Challenge, 5-tab Mobile Bottom Nav).
   - Tap **Learn** → test Level 1 Subject Cards, search `PLI` (matches POSB, not BODMAS), search `BODMAS` (2-tap direct Level 3 bottom sheet), browse Level 2 `Basic Arithmetic`.
   - Open **Video Classes** → play a Premium staging lesson and inspect the opaque watermark (`AA-XXXX-XXXX`), speed/seek/low-data controls, and Chapters/Notes tabs.
   - Open **Profile** → verify Payment History (`₹99`), Registered Devices, and Low-Data Mode toggle.
3. **Expired Subscriber (`expired.sub@staging.anjalkaran.local`):**
   - Confirm Dashboard shows `Membership: Free` and Premium video classes show the lock & upgrade CTA.
4. **Administrator (`admin@anjalkaran.com`):**
   - Open **Admin Panel → Video Lecture Bank** → test the **5-Step Add New Lesson Wizard** and **Bulk Import (`Load Sample B-MATH-EP001` → Validate → Import as Draft)**.

---

## 3. Next Decisions Needed from Owner
1. Execute P0 Razorpay live credential rotation ([22_RAZORPAY_SECURITY_REMEDIATION.md](./22_RAZORPAY_SECURITY_REMEDIATION.md)).
2. Authorize a separate cloud Firebase staging project (`anjalkaran-staging`) if you want a hosted private staging URL (`https://staging.anjalkaran.in` behind auth).
3. Supply Cloudflare Stream staging credentials and Razorpay Test Mode (`rzp_test_*`) keys.
4. Approve draft Premium pricing (`₹199/30d`, `₹499/90d`, `₹899/180d`, `₹1,499/365d`) when ready.
