# StudyVault Security Specification

## 1. Data Invariants
1. A non-admin student account can never self-assign `role: "admin"` or create a document inside `/admins/{userId}`.
2. User PII (`email`) in `/profiles/{userId}` is never readable by another non-admin student.
3. Student note submissions in `/notes/{noteId}` and `/uploads/{uploadId}` must always start with `status: "pending"` and `downloadCount: 0`.
4. Only verified administrators (`email_verified == true` for the configured admin email or present in `/admins/{uid}`) may transition a note to `approved` or `rejected`, mutate degrees/semesters/subjects/chapters, or delete public resources.
5. Public `list` queries on `/notes` only return documents where `resource.data.status == 'approved'` (unless queried by the owning contributor or an admin).
6. Document IDs must match `^[a-zA-Z0-9_\-]+$` with maximum length 128 characters.
7. Every string and array field is strictly bounded in size, and `create`/`update` operations enforce exact key allowlists (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly` on update) with `request.time` timestamps.

## 2. The "Dirty Dozen" Adversarial Test Payloads
1. **Identity Spoofing on Note Create**: Student sends `contributorUid: "someone-else"` -> `PERMISSION_DENIED`.
2. **Self-Approval State Skip**: Student creates note with `status: "approved"` -> `PERMISSION_DENIED`.
3. **Self-Assigned Admin Role**: New user writes `/profiles/{uid}` with `role: "admin"` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Student submits note with extra field `isVerified: true` -> `PERMISSION_DENIED`.
5. **Email Spoofing Attack**: Caller with `email: "faiz9063603@gmail.com"` and `email_verified: false` attempts admin write -> `PERMISSION_DENIED`.
6. **PII Blanket Read**: Student A executes `get` or `list` on Student B's `/profiles/{uidB}` -> `PERMISSION_DENIED`.
7. **Unscoped Pending Notes Scrape**: Unauthenticated visitor runs `list` on `/notes` without filtering `status == 'approved'` -> `PERMISSION_DENIED`.
8. **ID Poisoning**: Attacker writes `/notes/` with a 500-char ID or `/` characters -> `PERMISSION_DENIED`.
9. **Value Poisoning on Download Counter**: Caller increments `downloadCount` by `+1000` or sets a string -> `PERMISSION_DENIED`.
10. **Owner Approving Own Note on Update**: Student updates their pending note setting `status: "approved"` -> `PERMISSION_DENIED`.
11. **Report Tampering**: Non-admin user updates a report's `status` to `"resolved"` -> `PERMISSION_DENIED`.
12. **Timestamp Forgery**: Client creates a note with backdated `createdAt` not equal to `request.time` -> `PERMISSION_DENIED`.
