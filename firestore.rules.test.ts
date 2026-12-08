/**
 * Payload-First Security Test Specification for Maison TALLIT Firestore Rules.
 * Covers all 12 Dirty Dozen attack vectors against firestore.rules.
 */

export const DIRTY_DOZEN_CASES = [
  { name: 'Unauthenticated order create', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified email order create', expected: 'PERMISSION_DENIED' },
  { name: 'Identity spoofing on customerId', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow field injection across collections', expected: 'PERMISSION_DENIED' },
  { name: 'Client timestamp forgery on createdAt', expected: 'PERMISSION_DENIED' },
  { name: 'Initial status escalation (!= en_attente)', expected: 'PERMISSION_DENIED' },
  { name: 'PII blanket list scraping on /users and /orders', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user /users or /orders get', expected: 'PERMISSION_DENIED' },
  { name: 'Simple admin creating/deleting /users or editing /settings/atelier', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized/invalid document ID poisoning', expected: 'PERMISSION_DENIED' },
  { name: 'Orphaned order item without parent order', expected: 'PERMISSION_DENIED' },
  { name: 'Self-assigned super_admin or admin role escalation', expected: 'PERMISSION_DENIED' },
] as const;
