import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser } from '../db/users.ts';
import {
  ensureUserProfile,
  extractClientIp,
  getAdminRoleForUser,
  touchUserDeviceIp,
  verifyRequestDevice,
} from '../services/licensing/licenseEngine.ts';
import {
  PROTECTED_FOUNDER_EMAIL,
  getEffectiveExtraAdminEmailsSync,
} from '../services/admin/runtimeSecretsVault.ts';
import type { AccountStatus, AdminRoleType } from '../types/faiza.ts';

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUser?: DbUser;
  adminRole?: AdminRoleType | null;
  accountStatus?: AccountStatus;
  suspensionReason?: string | null;
  clientIp?: string;
  verifiedDevice?: {
    verified: boolean;
    deviceId: string | null;
    deviceName: string | null;
    devicePlatform: string | null;
  };
}

function readCookie(req: Request, name: string): string | null {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return part.slice(idx + 1).trim();
      }
    }
  }
  return null;
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing authentication token' });
  }

  const token = authHeader.split('Bearer ')[1];
  let decodedToken: DecodedIdToken;
  try {
    decodedToken = await adminAuth.verifyIdToken(token);
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired session' });
  }

  try {
    req.user = decodedToken;

    const email = decodedToken.email || `${decodedToken.uid}@faiza.local`;
    const dbUser = await getOrCreateUser(
      decodedToken.uid,
      email,
      typeof decodedToken.name === 'string' ? decodedToken.name : null
    );
    req.dbUser = dbUser;

    const clientIp = extractClientIp(
      req.headers as Record<string, string | string[] | undefined>,
      req.socket?.remoteAddress
    );
    req.clientIp = clientIp;

    const profile = await ensureUserProfile(dbUser.id);
    req.accountStatus = (profile?.accountStatus as AccountStatus) || 'ACTIVE';
    req.suspensionReason = profile?.suspensionReason ?? null;

    if (profile?.forceLogoutAfter && typeof decodedToken.auth_time === 'number') {
      if (decodedToken.auth_time * 1000 < profile.forceLogoutAfter.getTime()) {
        return res.status(401).json({
          error: 'Session terminated by administrator. Please sign in again.',
          code: 'FORCE_LOGOUT',
        });
      }
    }

    if (req.accountStatus === 'BANNED') {
      return res.status(403).json({
        error: `This FAIZA account has been permanently banned.${
          req.suspensionReason ? ` Reason: ${req.suspensionReason}` : ''
        }`,
        code: 'ACCOUNT_BANNED',
      });
    }

    if (
      req.accountStatus === 'SUSPENDED' &&
      !req.originalUrl.startsWith('/api/me') &&
      !req.originalUrl.startsWith('/api/notifications') &&
      !req.originalUrl.startsWith('/api/license/dashboard') &&
      !req.originalUrl.startsWith('/api/devices/register')
    ) {
      return res.status(403).json({
        error: `This FAIZA account is currently suspended.${
          req.suspensionReason ? ` Reason: ${req.suspensionReason}` : ''
        }`,
        code: 'ACCOUNT_SUSPENDED',
      });
    }

    const headerDeviceId =
      typeof req.headers['x-device-id'] === 'string' ? req.headers['x-device-id'] : null;
    const headerProof =
      typeof req.headers['x-device-proof'] === 'string'
        ? req.headers['x-device-proof']
        : readCookie(req, 'faiza_dev_proof');

    req.verifiedDevice = await verifyRequestDevice({
      userId: dbUser.id,
      deviceId: headerDeviceId,
      deviceProof: headerProof,
    });

    req.adminRole = await getAdminRoleForUser(dbUser.id, dbUser.email);
    void touchUserDeviceIp(dbUser.id, clientIp);

    next();
  } catch (error) {
    console.error('Database/session sync failed in requireAuth:', error);
    return res.status(500).json({ error: 'Failed to synchronize user account.' });
  }
};

const DEFAULT_ADMIN_EMAIL = PROTECTED_FOUNDER_EMAIL;

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const allAdmins = new Set(getEffectiveExtraAdminEmailsSync());
  allAdmins.add(DEFAULT_ADMIN_EMAIL);
  return allAdmins.has(email.trim().toLowerCase());
}

export function isVerifiedOwnerAccount(req: Pick<AuthRequest, 'dbUser' | 'adminRole'>): boolean {
  const email = req.dbUser?.email?.trim().toLowerCase();
  if (!email || email !== DEFAULT_ADMIN_EMAIL) return false;
  return Boolean(req.adminRole || isAdminEmail(email));
}

export const requireAdmin = async (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.dbUser) {
    return res.status(403).json({ error: 'Forbidden: Administrator access required' });
  }
  const role = req.adminRole ?? (await getAdminRoleForUser(req.dbUser.id, req.dbUser.email));
  if (!role && !isAdminEmail(req.dbUser.email)) {
    return res.status(403).json({ error: 'Forbidden: Administrator access required' });
  }
  req.adminRole = role || 'ADMIN';
  next();
};

export const requireOwnerAdmin = async (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.dbUser) {
    return res.status(403).json({ error: 'Forbidden: Founder access required' });
  }
  const role = req.adminRole ?? (await getAdminRoleForUser(req.dbUser.id, req.dbUser.email));
  req.adminRole = role;
  if (!isVerifiedOwnerAccount({ dbUser: req.dbUser, adminRole: role })) {
    return res.status(403).json({ error: 'Forbidden: Restricted to FAIZA Founder owner account' });
  }
  next();
};

