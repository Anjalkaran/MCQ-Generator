# ANJALKARAN — SECURITY EMULATOR TEST RESULTS

**Command:** `npx firebase emulators:exec --only auth,firestore,storage --project quizwiz-be479 "node scripts/verify-stage-b1-security-emulator.mjs"`  
**Result:** **41 / 41 PASS** (`0` failures, `0` rule evaluation exceptions).

## Actors Tested (9 Roles)
1. Unauthenticated visitor (`unauth`)
2. Student A (`studentA`, free)
3. Student B (`studentB`, legacy Pro)
4. Expired subscription (`expiredSub`)
5. Active Test Batch (`testBatchUser`)
6. Active Complete Course (`completeUser`)
7. Administrator (`admin@anjalkaran.com`, `admin: true`)
8. Revoked / demoted Administrator (`former-admin@test.local`, `admin: false`) + Disabled Admin (`disabled: true` in Firebase Auth)
9. Trusted Backend Service (`firebase-admin` Admin SDK)

## Verified Assertions (41/41)
- **Unauthenticated (6/6):** Denied `users`, `bookInterestRequests`, Storage `temp-materials` read & delete, Storage `study-materials` read; Allowed `bookstoreConfig` public read.
- **Student Profile & Escalation (7/7):** Allowed own `users/studentA` read, legacy `setDoc` with `isPro: false`, and safe `name` update; Denied cross-account `users/studentB` read, `isPro: true` update, `examEntitlements` update, and `admin`/`role` escalation.
- **Payments, Orders, Exam Keys & History (13/13):** Allowed own `payments` read and own `mcqHistory` create; Denied cross-account `payments`/`bookOrders`/`mcqHistory` read, `payments` & `mcqHistory` client tamper, `liveTestBank` read across Student A / Test Batch / Complete Course, `syllabusMCQs` client write, and unknown collection read.
- **Book Interest & Bookstore Config (2/2):** Denied student `bookInterestRequests` read and `bookstoreConfig` write.
- **Storage Paths (6/6):** Allowed Student A own `temp-materials` write and `study-materials` read; Denied Student B `temp-materials` read & delete, Student A `study-materials` write, and Complete Course `premium-materials` direct storage read.
- **Admin, Revoked Admin & Disabled Admin (7/7):** Denied revoked Admin `bookInterestRequests` & `liveTestBank` reads; Allowed active Admin `bookInterestRequests`, `liveTestBank`, `bookstoreConfig` write, and `premium-materials` read; Verified `disabled: true` on `disabledAdmin` in Firebase Auth.
