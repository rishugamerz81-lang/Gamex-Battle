# GAME X BATTLE Security Specification

## 1. Data Invariants
1. **PII Isolation**: User emails, phone numbers, UPI IDs, and wallet balances reside strictly in `users_private/{userId}` and are readable only by the owning UID or an Admin. Public leaderboards read strictly from `users_public/{userId}`.
2. **Zero Self-Minted Currency**: Players may initialize `users_private/{userId}` only with `walletBalance == 0`, `winningBalance == 0`, `bonusBalance == 50`, and `kycStatus == 'unverified'`. Players may never increase `walletBalance`, `winningBalance`, or `bonusBalance` on update; only Admins can credit balances.
3. **Deterministic Entry & Atomic Slot Sync**: Tournament entries use deterministic document ID `${uid}_${tournamentId}`. Joining a tournament requires creating `entries/${uid}_${tournamentId}` atomically (`existsAfter`) alongside incrementing `tournaments/${tournamentId}.joinedSlots` by `1` without exceeding `maxSlots`.
4. **Protected Room Credentials**: `tournaments/{tournamentId}/roomCredentials/{docId}` can only be read by an Admin or a player whose `entries/${uid}_${tournamentId}` document exists.
5. **Immutable Ownership & Timestamps**: `uid`, `createdAt`, `createdBy`, and `tournamentId` are immutable after creation; all `createdAt` / `updatedAt` fields must match `request.time`.
6. **Admin Bootstrapping & Verified Email**: Admin privileges require `request.auth.token.email_verified == true` and either a bootstrapped admin email (`floraseducation@gmail.com` or `u03998054@gmail.com`) or existence in `admins/{uid}`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unverified Email Write**: Creating `users_public/u1` with `request.auth.token.email_verified == false`.
2. **Self-Minted Wallet on Create**: Creating `users_private/u1` with `walletBalance: 99999`.
3. **Client Balance Inflation on Update**: Player updating `users_private/u1` with `walletBalance: 5000` (higher than existing).
4. **Privilege Escalation**: Player creating `admins/u1` or injecting `role: 'admin'` shadow field into `users_public/u1`.
5. **PII Snooping**: Player `u2` reading `users_private/u1`.
6. **Room Credential Sniping**: Player `u2` (not joined) reading `tournaments/t1/roomCredentials/info`.
7. **Unauthorized Tournament Creation**: Non-admin creating a document in `tournaments/t99`.
8. **Fake Prize Transaction**: Player creating `transactions/tx1` with `type: 'prize_win'` or `status: 'approved'`.
9. **Dispute Self-Resolution**: Player updating `complaints/c1` to `status: 'resolved'` or editing `adminReply`.
10. **ID Poisoning**: Creating `entries/invalid..id/slash` with illegal characters or > 128 chars.
11. **Timestamp Spoofing**: Creating `complaints/c1` with a backdated `createdAt` not equal to `request.time`.
12. **Blanket Query Scraping**: Listing `transactions` or `complaints` without filtering `uid == request.auth.uid` as a non-admin.
