# Security Specification — DOMINÓ RD ONLINE

## 1. Data Invariants
1. **PII Isolation**: Public profiles (`/users/{userId}`) never contain `email` or phone numbers. Email lives exclusively in `/userPrivate/{userId}` with owner-only `get`, `create`, and `update`.
2. **Owner Integrity**: Every user profile, friend entry, and match record enforces `uid == request.auth.uid` (or `ownerId == request.auth.uid`) on creation and marks ownership fields immutable on update.
3. **Leaderboard Integrity**: Users cannot arbitrarily jump coins or points in a single update (`coins` and `points` deltas are strictly capped per update, and negative totals are forbidden). Initial balances start at `1000` coins, `0` points, `0` wins/losses.
4. **Immutable Match History**: Once created, documents in `/matches/{matchId}` cannot be updated or deleted by clients. List queries require `resource.data.ownerId == request.auth.uid`.
5. **Path Hardening**: All document IDs (`userId`, `friendUid`, `matchId`) must match `^[a-zA-Z0-9_\-]+$` and stay within 128 characters.

## 2. Dirty Dozen Malicious Payloads
1. **Shadow Field Injection on Profile Create**: Adding `isAdmin: true` to `/users/{uid}` -> DENIED (`hasOnly`).
2. **Email Leak via Public Profile**: Including `email: "a@b.com"` in `/users/{uid}` -> DENIED (`hasOnly`).
3. **Cross-Account Profile Hijack**: Creating `/users/otherUid` while signed in as `uid` -> DENIED (`userId == request.auth.uid`).
4. **Arbitrary Coin Inflation on Create**: Creating `/users/{uid}` with `coins: 9999999` -> DENIED (`incoming().coins == 1000`).
5. **Arbitrary Coin Inflation on Update**: Updating `/users/{uid}` with `coins: existing().coins + 50000` -> DENIED (bounded delta check).
6. **Spoofed Match Owner**: Creating `/matches/{matchId}` with `ownerId: "victimUid"` -> DENIED.
7. **Mutating Finished Match History**: Updating `result: "win"` on an existing `/matches/{matchId}` -> DENIED (`allow update: if false`).
8. **Deleting Loss History**: Deleting `/matches/{matchId}` -> DENIED (`allow delete: if false`).
9. **Unverified Email Write**: Writing with `request.auth.token.email_verified == false` -> DENIED.
10. **Reading Another User's Private Email**: Reading `/userPrivate/otherUid` -> DENIED.
11. **Oversized Display Name / Motto**: Setting `motto` to 5000 characters -> DENIED (`size() <= 80`).
12. **Path Variable Poisoning**: Using `matchId` with spaces/slashes/1500 chars -> DENIED (`isValidId`).
