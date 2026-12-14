# Security Specification — Mentoria360 (LGPD & Zero-Trust RBAC)

## 1. Data Invariants
1. **Default Deny**: All unspecified Firestore paths deny read and write by default.
2. **RBAC Isolation**: Role privileges are resolved exclusively from `/staff_profiles/{uid}` or the bootstrapped verified admin email (`barcelar34@gmail.com` with `email_verified == true`). Client-supplied roles or custom claims are never trusted.
3. **No Self-Privilege Escalation**: Staff users cannot create or update their own `/staff_profiles/{uid}` document to `coordenacao` or `mentor`.
4. **Split-Collection PII/Clinical Isolation**:
   - `/pei_records/{studentId}` is strictly restricted to `coordenacao`.
   - `/dietary_alerts/{alertId}` is isolated so `apoio_eventos` can only read dietary restrictions without accessing `/students`, `/timeline_records`, `/support_plans`, or `/care_alerts`.
5. **Visibility Enforcement on Timeline & Care Alerts**:
   - `restrito_coordenacao` records are readable only by `coordenacao` or their original verified author.
   - `mentoria` records are readable only by `coordenacao` and `mentor`.
   - `geral` records are readable by `coordenacao`, `mentor`, and `professor`.
6. **Immutable Audit Trail**: `/audit_logs/{logId}` is append-only (`update` and `delete` strictly forbidden); `actorUid` must equal `request.auth.uid`, and `createdAt` must equal `request.time`.
7. **Temporal & Structural Integrity**: All `createdAt` / `updatedAt` timestamps must match `request.time`; all string/array fields enforce bounded `.size()` limits; no shadow fields allowed.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: Request with `email: "barcelar34@gmail.com"` and `email_verified: false` attempting to read `/pei_records/stu_01`.
2. **Self-Assigned Coordenacao Role**: Authenticated non-admin creating `/staff_profiles/{uid}` with `role: "coordenacao"`.
3. **Apoio/Eventos PII Scraping**: User with `role: "apoio_eventos"` attempting `list` or `get` on `/students` or `/timeline_records`.
4. **Professor Reading Restricted Incident**: User with `role: "professor"` reading `/timeline_records/{id}` where `visibilityLevel == "restrito_coordenacao"`.
5. **Professor Reading Clinical PEI**: User with `role: "professor"` or `role: "mentor"` attempting `get` on `/pei_records/stu_01`.
6. **Shadow Field Injection**: Mentor creating a `timeline_records` document with extra ghost field `isAdminApproved: true`.
7. **Author UID Spoofing**: Mentor creating a `timeline_records` document where `authorUid != request.auth.uid`.
8. **Backdated Timestamp Forgery**: Creating a `timeline_records` document with client-supplied `createdAt` not equal to `request.time`.
9. **Terminal State Reopening**: Non-admin attempting to update a `timeline_records` document whose `followUpStatus` is already `"resolvido"`.
10. **Audit Log Tampering**: Even a `coordenacao` user attempting `update` or `delete` on `/audit_logs/{logId}`.
11. **ID Poisoning / Oversized Payload**: Writing to `/students/{1500_char_id}` or injecting a 10KB string into `summary`.
12. **Array Overflow Attack**: Updating `/students/{id}` with `areasOfInterest` containing > 10 entries or non-string first element.
