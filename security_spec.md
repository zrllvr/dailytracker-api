# DailyTracker Firestore Security Specification

## 1. Data Invariants
1. User profile documents at `/users/{userId}` contain PII (`email`) and may only be read, created, or updated by the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`). Blanket `list` on `/users` is denied.
2. Subcollections under `/users/{userId}/goals/{goalId}` and `/users/{userId}/meals/{mealId}` inherit ownership from `{userId}` AND verify the parent `/users/{userId}` exists (`exists(...)`) and `incoming().uid == request.auth.uid`.
3. Every document write strictly enforces required keys, allowed keys (`hasOnly`), string length bounds, numeric ranges, regex ID validation (`^[a-zA-Z0-9_\\-]+$`), immutable `createdAt`/`uid`, and server-verified timestamps (`request.time`).

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write to `/users/uid1`. -> `PERMISSION_DENIED`
2. Unverified email (`email_verified == false`) attempting profile write. -> `PERMISSION_DENIED`
3. Cross-user read (`uid2` reading `/users/uid1`). -> `PERMISSION_DENIED`
4. Identity spoofing (`uid2` creating `/users/uid2` with `uid: "uid1"`). -> `PERMISSION_DENIED`
5. Shadow field injection (`extraAdmin: true` on `/users/uid1`). -> `PERMISSION_DENIED`
6. Invalid `accentColor: "neon"` outside enum allowlist. -> `PERMISSION_DENIED`
7. Oversized `bio` (> 300 chars) or oversized `displayName` (> 100 chars). -> `PERMISSION_DENIED`
8. Client-forged `createdAt` or `updatedAt` timestamp != `request.time`. -> `PERMISSION_DENIED`
9. Updating immutable `createdAt` or `uid` on profile update. -> `PERMISSION_DENIED`
10. Invalid path ID (`mealId` with 200 chars or special chars). -> `PERMISSION_DENIED`
11. Negative calories (`calories: -100`) on `MealDoc`. -> `PERMISSION_DENIED`
12. Query scraping (`list` on `/users` or cross-user `list` on `/users/uid1/meals`). -> `PERMISSION_DENIED`
