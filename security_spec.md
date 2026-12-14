# QalamPlay Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity Integrity**: Every user-owned document (`activities`, `classrooms`, `assignments`, `collections`, `organizations`) MUST enforce `incoming().ownerId == request.auth.uid` on create and `incoming().ownerId == existing().ownerId` on update.
2. **PII Isolation**: User email addresses and subscription tier details live under `/users/{userId}/private/{docId}` and are readable/writable ONLY by the owner (`request.auth.uid == userId`) or a verified admin (`isAdmin()`).
3. **Self-Assigned Privilege Prevention**: Users cannot assign themselves `school_admin` or `org_admin` or write to `/admins/{uid}` directly.
4. **Temporal Integrity**: `createdAt` and `updatedAt` timestamps on Firestore writes MUST equal `request.time` and `createdAt` is immutable on update.
5. **Terminal State Locking**: Once a `submission` reaches `status == 'completed'`, non-admin users cannot mutate its score, accuracy, or status.
6. **Path Variable Hardening**: Every single-document path ID (`{userId}`, `{activityId}`, `{classroomId}`, `{assignmentId}`, `{submissionId}`, `{collectionId}`, `{notificationId}`, `{orgId}`) MUST satisfy `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
7. **Secure List Queries**: Every `allow list` rule evaluates `resource.data` (e.g., `resource.data.visibility == 'public' || resource.data.ownerId == request.auth.uid`) rather than delegating filtering to the client.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Shadow Field Injection on Activity Create**: `{ id: "act1", ownerId: uid, ..., isFeaturedByAdmin: true }` -> Blocked by `keys().hasOnly(...)`.
2. **Identity Spoofing on Activity Create**: `{ id: "act2", ownerId: "other-user-uid", ... }` -> Blocked by `incoming().ownerId == request.auth.uid`.
3. **Owner Mutation on Activity Update**: `{ ownerId: "attacker-uid" }` -> Blocked by `incoming().ownerId == existing().ownerId` & `affectedKeys().hasOnly(...)`.
4. **Unverified Email Spoof**: Request where `request.auth.token.email == "abumahdi.harazi@gmail.com"` and `request.auth.token.email_verified == false` -> Blocked by `email_verified == true`.
5. **PII Blanket Read**: Authenticated non-owner reads `/users/victimUid/private/info` -> Blocked by `isOwner(userId)`.
6. **Blanket List Scraping**: Unauthenticated or cross-tenant `list` on `/classrooms` -> Blocked by `resource.data.ownerId == request.auth.uid`.
7. **1MB String Poisoning in ID**: `/activities/` + 1500-char ID -> Blocked by `isValidId(activityId)` (`<= 128`).
8. **Invalid Regex ID**: `/activities/act..traversal` -> Blocked by `isValidId()` regex `^[a-zA-Z0-9_\-]+$`.
9. **Client Timestamp Forgery**: `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> Blocked by `incoming().createdAt == request.time`.
10. **Terminal Submission Score Tampering**: Updating a `completed` submission's `score` from 40 to 100 -> Blocked by terminal state lock (`existing().status != 'completed'`).
11. **Privilege Escalation in Public Profile**: Updating `/users/{uid}` with `role: 'org_admin'` when not admin -> Blocked by `affectedKeys()` / role whitelist check.
12. **Orphan Assignment Creation**: Creating an `assignment` referencing a non-existent `classroomId` or someone else's classroom -> Blocked by `exists()` / `get()` on parent classroom.
