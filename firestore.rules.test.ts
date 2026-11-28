/**
 * FAIZA Firestore Security Rules Adversarial Test Suite Specification
 * Verifies all "Dirty Dozen" adversarial payloads from security_spec.md
 * against the Eight Pillars in firestore.rules.
 */

export interface SecurityTestCase {
  id: string;
  title: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOW';
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 'DD-01',
    title: 'Shadow field injection (isAdmin) on /users/{userId} create',
    operation: 'create',
    path: '/users/user-1',
    auth: { uid: 'user-1', email: 'u1@example.com', email_verified: true },
    payload: {
      uid: 'user-1',
      email: 'u1@example.com',
      displayName: 'User One',
      isAdmin: true,
      createdAt: 'SERVER_TIME',
      updatedAt: 'SERVER_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    title: 'Identity spoofing (mismatched uid) on /users/{userId} create',
    operation: 'create',
    path: '/users/user-1',
    auth: { uid: 'user-1', email: 'u1@example.com', email_verified: true },
    payload: {
      uid: 'user-2',
      email: 'u1@example.com',
      displayName: 'Spoofed',
      createdAt: 'SERVER_TIME',
      updatedAt: 'SERVER_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    title: 'Cross-user PII read on /users/{userId}',
    operation: 'get',
    path: '/users/user-1',
    auth: { uid: 'user-2', email: 'u2@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    title: 'Unverified email admin spoof attack',
    operation: 'get',
    path: '/users/user-1',
    auth: { uid: 'attacker', email: 'faisal.sokal55@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    title: 'Self-assigned role escalation on /admins/{adminId}',
    operation: 'create',
    path: '/admins/user-1',
    auth: { uid: 'user-1', email: 'u1@example.com', email_verified: true },
    payload: {
      uid: 'user-1',
      email: 'u1@example.com',
      role: 'SUPER_ADMIN',
      createdAt: 'SERVER_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    title: 'Immutable createdAt tampering on /users/{userId} update',
    operation: 'update',
    path: '/users/user-1',
    auth: { uid: 'user-1', email: 'u1@example.com', email_verified: true },
    payload: {
      displayName: 'Updated Name',
      createdAt: '1999-01-01T00:00:00Z',
      updatedAt: 'SERVER_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    title: 'Client-forged createdAt timestamp on create',
    operation: 'create',
    path: '/users/user-1',
    auth: { uid: 'user-1', email: 'u1@example.com', email_verified: true },
    payload: {
      uid: 'user-1',
      email: 'u1@example.com',
      displayName: 'User One',
      createdAt: '2099-01-01T00:00:00Z',
      updatedAt: 'SERVER_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    title: 'Orphaned subcollection write without existing parent user doc',
    operation: 'create',
    path: '/users/orphan-user/preferences/default',
    auth: { uid: 'orphan-user', email: 'orphan@example.com', email_verified: true },
    payload: {
      ownerId: 'orphan-user',
      theme: 'dark',
      accentColor: 'violet',
      language: 'Auto',
      updatedAt: 'SERVER_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    title: 'Path ID poisoning with invalid characters / >128 chars',
    operation: 'create',
    path: `/users/${'a'.repeat(140)}`,
    auth: { uid: 'a'.repeat(140), email: 'u1@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    title: 'Oversized displayName resource poisoning (>120 chars)',
    operation: 'create',
    path: '/users/user-1',
    auth: { uid: 'user-1', email: 'u1@example.com', email_verified: true },
    payload: {
      uid: 'user-1',
      email: 'u1@example.com',
      displayName: 'x'.repeat(200),
      createdAt: 'SERVER_TIME',
      updatedAt: 'SERVER_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    title: 'Invalid enum value on /users/{userId}/preferences/{prefId}',
    operation: 'create',
    path: '/users/user-1/preferences/default',
    auth: { uid: 'user-1', email: 'u1@example.com', email_verified: true },
    payload: {
      ownerId: 'user-1',
      theme: 'neon-invalid',
      accentColor: 'violet',
      language: 'Auto',
      updatedAt: 'SERVER_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    title: 'Unauthorized collection list scraping on /users',
    operation: 'list',
    path: '/users',
    auth: { uid: 'user-1', email: 'u1@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
