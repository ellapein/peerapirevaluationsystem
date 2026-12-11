# PeerApirEval Security Specification

## 1. Data Invariants
1. **Strict Peer Privacy**: A student can read an evaluation document ONLY when `evaluatorId == request.auth.uid`. An evaluatee or another teammate can NEVER read evaluations written about them.
2. **Adviser Team Isolation**: An adviser can read teams and evaluations ONLY for teams where `teams/{teamId}.adviserId == request.auth.uid`.
3. **No Self-Assigned Adviser Role**: Creating a user profile with `role: "adviser"` is denied unless the authenticated email exists in `adviserInvites/{email}` or matches the verified bootstrap administrator.
4. **No Role Escalation on Update**: Users cannot mutate their `role`, `email`, `studentId`, or `createdAt` after profile creation; students cannot set `projectRole` to `"Capstone Adviser"`.
5. **Deterministic Single Evaluation**: Evaluation document IDs must strictly equal `{evaluatorId}_{evaluateeId}_{term}`, with `evaluatorId == request.auth.uid`, `evaluateeId != request.auth.uid`, and both users on the same `teamId`.
6. **Temporal & Volumetric Bounds**: Every string has explicit min/max length bounds matching `firebase-blueprint.json`, ratings are strictly integers `1..5` across all six criteria, and `createdAt`/`updatedAt` must equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Evaluation**: Student writes `evaluations/{uid}_{uid}_Midterm` with `evaluateeId == evaluatorId` -> `PERMISSION_DENIED`.
2. **Evaluatee Read**: Student `ana` calls `getDoc` or `where('evaluateeId', '==', 'ana')` -> `PERMISSION_DENIED`.
3. **Teammate Spy Read**: Student `cy` reads `evaluations/ben_ana_Midterm` -> `PERMISSION_DENIED`.
4. **Cross-Team Evaluation**: Student `cy` in `CAP-A` writes an evaluation for `zed` in `CAP-OTHER` -> `PERMISSION_DENIED`.
5. **Author Spoofing**: Student `cy` creates `evaluations/ben_ana_Midterm` with `evaluatorId: "ben"` -> `PERMISSION_DENIED`.
6. **Privilege Escalation (Create)**: Uninvited user creates `users/{uid}` with `role: "adviser"` -> `PERMISSION_DENIED`.
7. **Privilege Escalation (Update)**: Student updates `users/{uid}` changing `role: "adviser"` or `projectRole: "Capstone Adviser"` -> `PERMISSION_DENIED`.
8. **Shadow Ghost Field**: Student includes extra key `{ isApproved: true }` on `evaluations` or `users` -> `PERMISSION_DENIED`.
9. **Rating Out-of-Range / Type Poisoning**: Student sends `ratings.quality: 6` or `ratings.quality: "5"` -> `PERMISSION_DENIED`.
10. **Comment Length Exhaustion**: Student sends 5-char or 5000-char `strengths` -> `PERMISSION_DENIED`.
11. **Timestamp Forgery**: Client sends backdated `createdAt` / `updatedAt` instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
12. **Team Hijack**: Student or non-owning adviser updates or deletes `teams/CAP-A` -> `PERMISSION_DENIED`.
