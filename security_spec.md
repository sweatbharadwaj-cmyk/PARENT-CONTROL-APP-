# GuardianShield Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Parent Isolation (PII Boundary)**: Every Parent profile (`/users/{userId}`) and all family subcollections (`devices`, `geofences`, `alerts`, `settings`) are accessible ONLY by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **Master Gate Relational Sync**: Every subcollection document under `/users/{userId}/...` requires the parent `/users/{userId}` document to exist (`exists(/databases/$(database)/documents/users/$(userId))`) and `ownerId == userId == request.auth.uid`.
3. **Immutable Ownership & Creation Time**: `ownerId` (or `uid` on UserProfile) and `createdAt` can NEVER be changed after creation.
4. **Server-Authoritative Temporal Integrity**: `createdAt == request.time` on create and `updatedAt == request.time` on create and update.
5. **Path ID Hardening**: All document IDs (`userId`, `deviceId`, `zoneId`, `alertId`, `settingId`) must satisfy `^[a-zA-Z0-9_\-]+$` and `.size() <= 128` on single-document operations (`get`, `create`, `update`, `delete`).
6. **Terminal Alert Lock**: Once a safety alert has `acknowledged == true`, it cannot be mutated back or overwritten.
7. **Volumetric & Array Caps**: Every string enforces explicit `.size() <= maxLength`; arrays (`apps <= 30`, `customKeywords <= 50`, `quadSlots <= 4`) enforce strict size caps and element type checks.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Cross-Tenant PII Read**: User B attempts `get(/users/userA)`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create `/users/userA/devices/DEV-1`.
3. **Owner Spoofing**: User A attempts to create `/users/userA/devices/DEV-1` with `{ ownerId: "userB", ... }`.
4. **Shadow Ghost Field Injection**: User A creates or updates a device with an unlisted field `{ isAdmin: true }`.
5. **Orphaned Subcollection Write**: User A writes `/users/userA/devices/DEV-1` before `/users/userA` profile exists.
6. **Path ID Poisoning**: User A attempts to create a device with a 200-char or `$bad/id` document ID.
7. **Client Timestamp Forgery**: User A sets `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()`.
8. **Immutable Field Mutation**: User A updates `/users/userA/devices/DEV-1` trying to change `ownerId` or `createdAt`.
9. **Value Poisoning**: User A updates allowed key `screenLocked` with a 1MB string instead of boolean.
10. **Unbounded Array Exhaustion**: User A updates `/users/userA/settings/family` with 100 `customKeywords` (> 50 limit).
11. **Terminal Alert Tampering**: User A tries to flip an already-acknowledged alert (`acknowledged: true`) back to `false` or alter `snippet`.
12. **Blanket List Scraping**: User B runs `list(/users/userA/devices)` without matching `resource.data.ownerId == request.auth.uid`.
