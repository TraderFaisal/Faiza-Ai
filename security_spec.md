# FAIZA Firestore Security Specification (Phase 0 — Payload-First TDD)

## 1. Data Invariants
1. **Identity Integrity (`UserAccount`)**: A document at `/users/{userId}` can only be created or read by the authenticated, email-verified user whose `request.auth.uid == userId` (or a verified admin). `uid` must equal `userId` and `request.auth.uid`, and `email` must match `request.auth.token.email`.
2. **Master Gate & Subcollection Sync (`UserPreference`)**: A document at `/users/{userId}/preferences/{prefId}` cannot exist without an existing parent `/users/{userId}` belonging to `request.auth.uid`, verified via `exists()` and `get()`.
3. **No Client-Assigned Roles (`AdminUser`)**: Users can never create, update, or delete `/admins/{adminId}` unless they are already a verified bootstrapped/existing admin.
4. **No PII Blanket Reads or Collection Scraping**: All `list` operations on `/users`, `/users/{userId}/preferences`, `/admins`, and `/test` are explicitly denied (`allow list: if false;`) or restricted to owner-scoped resources.
5. **Temporal & Structural Integrity**: `createdAt` is immutable and must equal `request.time` on creation; `updatedAt` must equal `request.time` on both creation and update. Extra shadow fields are blocked via strict `hasAll` + `hasOnly` + `affectedKeys().hasOnly()`.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Fail with PERMISSION_DENIED)
1. **Shadow Field Injection on User Create**: `{ "uid": "u1", "email": "u1@example.com", "displayName": "User", "isAdmin": true, "createdAt": "<request.time>", "updatedAt": "<request.time>" }` -> Rejected by `hasOnly(...)`.
2. **Identity Spoofing on User Create**: Authenticated as `u1`, writing to `/users/u1` with `"uid": "u2"` -> Rejected by `data.uid == request.auth.uid`.
3. **Cross-User Read (PII Leak)**: Authenticated as `u2`, calling `get(/users/u1)` -> Rejected by `isOwner(userId) || isAdmin()`.
4. **Unverified Email Admin Spoof**: Authenticated with `email: "faisal.sokal55@gmail.com"` and `email_verified: false` -> Rejected by `request.auth.token.email_verified == true`.
5. **Client Privilege Escalation**: Non-admin user `u1` creating `/admins/u1` with `"role": "SUPER_ADMIN"` -> Rejected by `isAdmin()`.
6. **Immutable `createdAt` Tampering**: Owner updating `/users/u1` and altering `createdAt` -> Rejected by `affectedKeys().hasOnly(...)` and `incoming().createdAt == existing().createdAt`.
7. **Forged Future Timestamp**: Creating `/users/u1` with client-supplied `createdAt` != `request.time` -> Rejected by `data.createdAt == request.time`.
8. **Orphaned Subcollection Write**: Creating `/users/u1/preferences/default` when `/users/u1` does not exist -> Rejected by parent Master Gate `get()`/`exists()`.
9. **Path ID Poisoning (Oversized ID)**: Writing `/users/<150-char-string>` or `/users/bad$id` -> Rejected by `isValidId(userId)`.
10. **String Resource Exhaustion**: Writing `/users/u1` with a 5,000-character `displayName` -> Rejected by `data.displayName.size() <= 120`.
11. **Invalid Enum Value**: Writing `/users/u1/preferences/default` with `"theme": "neon"` or `"language": "Klingon"` -> Rejected by enum check in `isValidUserPreference`.
12. **Collection Scraping List Query**: Unauthenticated or authenticated user running `list` on `/users` or `/admins` -> Rejected by `allow list: if false`.
