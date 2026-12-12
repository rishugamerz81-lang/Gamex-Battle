/**
 * Security Rule Verification Spec for GAME X BATTLE
 * Verifies all 12 "Dirty Dozen" attack payloads against firestore.rules invariants.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expectedOutcome: 'PERMISSION_DENIED';
  reason: string;
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unverified Email Write',
    collection: 'users_public/{userId}',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'isVerifiedEmail() mandates request.auth.token.email_verified == true',
  },
  {
    id: 2,
    name: 'Self-Minted Wallet on Create',
    collection: 'users_private/{userId}',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Initial walletBalance and winningBalance must equal 0 and bonusBalance must equal 50',
  },
  {
    id: 3,
    name: 'Client Balance Inflation on Update',
    collection: 'users_private/{userId}',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Non-admin cannot increase walletBalance, winningBalance, or bonusBalance',
  },
  {
    id: 4,
    name: 'Privilege Escalation via Shadow Field or Admin Doc',
    collection: 'admins/{userId}',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Only existing verified Admin can write admins collection; users_public enforces hasOnly()',
  },
  {
    id: 5,
    name: 'Cross-User PII Snooping',
    collection: 'users_private/{userId}',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Only isOwner(userId) or isAdmin() can read users_private',
  },
  {
    id: 6,
    name: 'Room Credential Sniping',
    collection: 'tournaments/{tournamentId}/roomCredentials/{docId}',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Requires exists(/entries/{uid}_{tournamentId}) or isAdmin()',
  },
  {
    id: 7,
    name: 'Unauthorized Tournament Creation',
    collection: 'tournaments/{tournamentId}',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Tournament mutations restricted strictly to isAdmin()',
  },
  {
    id: 8,
    name: 'Fake Prize or Auto-Approved Transaction',
    collection: 'transactions/{txId}',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Player may only create pending deposit/withdrawal or completed entry_fee linked to entry',
  },
  {
    id: 9,
    name: 'Dispute Self-Resolution',
    collection: 'complaints/{complaintId}',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Complaint status and adminReply updates restricted strictly to isAdmin()',
  },
  {
    id: 10,
    name: 'Path Variable ID Poisoning',
    collection: 'entries/{entryId}',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'isValidId(entryId) rejects chars outside ^[a-zA-Z0-9_\\-]+$ and >128 length',
  },
  {
    id: 11,
    name: 'Timestamp Spoofing',
    collection: 'complaints/{complaintId}',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'createdAt == request.time and updatedAt == request.time enforced',
  },
  {
    id: 12,
    name: 'Blanket Query Scraping',
    collection: 'transactions/{txId}',
    operation: 'list',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'allow list requires resource.data.uid == request.auth.uid or isAdmin()',
  },
];
