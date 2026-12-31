import { clearGmailAccessToken, getGmailAccessToken } from '../lib/firebase.ts';
import { safeParseJsonResponse } from '../utils/safeJson.ts';
import type {
  GmailComposeDraft,
  GmailMessageDetail,
  GmailMessageSummary,
} from '../types/faiza.ts';

const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';

export class GmailAuthError extends Error {
  status?: number;
  needsModifyUpgrade?: boolean;
  isPolicy403?: boolean;

  constructor(
    message = 'Please connect your Google account with Gmail permissions to continue.',
    meta?: { status?: number; needsModifyUpgrade?: boolean; isPolicy403?: boolean }
  ) {
    super(message);
    this.name = 'GmailAuthError';
    this.status = meta?.status;
    this.needsModifyUpgrade = meta?.needsModifyUpgrade;
    this.isPolicy403 = meta?.isPolicy403;
  }
}

function requireToken(): string {
  const token = getGmailAccessToken();
  if (!token) {
    throw new GmailAuthError();
  }
  return token;
}

async function gmailFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = requireToken();
  const res = await fetch(`${GMAIL_API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers as Record<string, string> | undefined),
    },
  });

  if (res.status === 401) {
    clearGmailAccessToken();
    let msg = 'Gmail authorization expired. Please reconnect Gmail.';
    try {
      const errData = await res.json();
      if (errData?.error?.message) msg = errData.error.message;
    } catch {
      // ignore
    }
    throw new GmailAuthError(msg, { status: 401 });
  }

  if (res.status === 403) {
    let rawMsg = '';
    try {
      const errData = await res.json();
      if (errData?.error?.message) rawMsg = String(errData.error.message);
    } catch {
      // ignore
    }
    const lower = rawMsg.toLowerCase();
    const isScopeInsufficient =
      lower.includes('insufficient') ||
      lower.includes('scope') ||
      path.includes('/modify') ||
      path.includes('/trash');
    if (isScopeInsufficient) {
      throw new GmailAuthError(
        'Additional permission (gmail.modify) is needed for Trash or Mark-Read. Click "Upgrade Permission" to enable it.',
        { status: 403, needsModifyUpgrade: true }
      );
    }
    throw new GmailAuthError(
      rawMsg ||
        'Gmail returned 403 Forbidden. Check Google Cloud OAuth Consent Screen Test Users and authorized domains.',
      { status: 403, isPolicy403: true }
    );
  }

  if (!res.ok) {
    let errMsg = `Gmail request failed (${res.status})`;
    try {
      const errData = await res.json();
      if (errData?.error?.message) errMsg = errData.error.message;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }

  if (res.status === 204) return {} as T;
  return safeParseJsonResponse<T>(res, 'Gmail API');
}

// Clean header values against CRLF header injection
function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

export function isValidEmailAddressList(raw: string): boolean {
  const parts = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0) return false;
  const emailPattern = /^(?:[^<>]+<\s*)?[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+(?:\s*>)?$/;
  return parts.every((p) => emailPattern.test(p));
}

function toBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function toBase64UrlUtf8(str: string): string {
  return toBase64Utf8(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeRfc2047Subject(subject: string): string {
  const clean = sanitizeHeaderValue(subject);
  if (/^[\x20-\x7E]*$/.test(clean)) return clean;
  return `=?UTF-8?B?${toBase64Utf8(clean)}?=`;
}

function buildRawMimeEmail(draft: GmailComposeDraft): string {
  const to = sanitizeHeaderValue(draft.to);
  if (!isValidEmailAddressList(to)) {
    throw new Error('Please enter at least one valid recipient email address.');
  }
  const subject = encodeRfc2047Subject(draft.subject || '(No Subject)');
  const lines: string[] = [
    `To: ${to}`,
    ...(draft.cc?.trim() && isValidEmailAddressList(draft.cc)
      ? [`Cc: ${sanitizeHeaderValue(draft.cc)}`]
      : []),
    ...(draft.bcc?.trim() && isValidEmailAddressList(draft.bcc)
      ? [`Bcc: ${sanitizeHeaderValue(draft.bcc)}`]
      : []),
    `Subject: ${subject}`,
    ...(draft.replyToMessageId?.trim()
      ? [
          `In-Reply-To: ${sanitizeHeaderValue(draft.replyToMessageId)}`,
          `References: ${sanitizeHeaderValue(draft.replyToMessageId)}`,
        ]
      : []),
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    draft.body.replace(/\r?\n/g, '\r\n'),
  ];

  return toBase64UrlUtf8(lines.join('\r\n'));
}

function decodeBase64Url(data?: string): string {
  if (!data) return '';
  try {
    const normalized = data.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  } catch {
    return '';
  }
}

interface RawGmailHeader {
  name: string;
  value: string;
}

interface RawGmailPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: RawGmailPart[];
}

interface RawGmailMessage {
  id: string;
  threadId: string;
  snippet?: string;
  labelIds?: string[];
  payload?: {
    headers?: RawGmailHeader[];
    mimeType?: string;
    body?: { data?: string };
    parts?: RawGmailPart[];
  };
}

function getHeader(headers: RawGmailHeader[] | undefined, name: string): string {
  if (!headers) return '';
  const target = name.toLowerCase();
  return headers.find((h) => h.name.toLowerCase() === target)?.value || '';
}

function stripHtmlTags(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractReadableBody(payload?: RawGmailMessage['payload']): string {
  if (!payload) return '';

  const findPart = (part: RawGmailPart, mime: string): string | null => {
    if (part.mimeType === mime && part.body?.data) {
      return decodeBase64Url(part.body.data);
    }
    if (part.parts) {
      for (const child of part.parts) {
        const res = findPart(child, mime);
        if (res) return res;
      }
    }
    return null;
  };

  const plain = findPart(payload, 'text/plain');
  if (plain) return plain.trim();

  const html = findPart(payload, 'text/html');
  if (html) return stripHtmlTags(html);

  if (payload.body?.data) {
    const raw = decodeBase64Url(payload.body.data);
    return payload.mimeType === 'text/html' ? stripHtmlTags(raw) : raw.trim();
  }
  return '';
}

function mapRawToSummary(raw: RawGmailMessage, draftId?: string): GmailMessageSummary {
  const headers = raw.payload?.headers;
  const labelIds = raw.labelIds || [];
  return {
    id: raw.id,
    draftId,
    threadId: raw.threadId,
    subject: getHeader(headers, 'Subject') || '(No Subject)',
    from: getHeader(headers, 'From') || 'Unknown Sender',
    to: getHeader(headers, 'To') || '',
    date: getHeader(headers, 'Date') || '',
    snippet: raw.snippet || '',
    unread: labelIds.includes('UNREAD'),
    labelIds,
  };
}

export const gmailClient = {
  async getProfile() {
    return gmailFetch<{ emailAddress: string; messagesTotal: number; threadsTotal: number }>(
      '/profile'
    );
  },

  async listMessages(
    folder: 'INBOX' | 'SENT' | 'ALL',
    query = '',
    maxResults = 15
  ): Promise<GmailMessageSummary[]> {
    const params = new URLSearchParams({ maxResults: String(maxResults) });
    if (folder === 'INBOX') params.append('labelIds', 'INBOX');
    else if (folder === 'SENT') params.append('labelIds', 'SENT');
    if (query.trim()) params.set('q', query.trim());

    const list = await gmailFetch<{ messages?: Array<{ id: string; threadId: string }> }>(
      `/messages?${params.toString()}`
    );
    const items = list.messages || [];
    if (items.length === 0) return [];

    const details = await Promise.all(
      items.slice(0, maxResults).map((m) =>
        gmailFetch<RawGmailMessage>(
          `/messages/${encodeURIComponent(m.id)}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Date`
        )
      )
    );
    return details.map((d) => mapRawToSummary(d));
  },

  async listDrafts(maxResults = 15): Promise<GmailMessageSummary[]> {
    const list = await gmailFetch<{ drafts?: Array<{ id: string; message: { id: string } }> }>(
      `/drafts?maxResults=${maxResults}`
    );
    const items = list.drafts || [];
    if (items.length === 0) return [];

    const details = await Promise.all(
      items.slice(0, maxResults).map(async (d) => {
        const msg = await gmailFetch<RawGmailMessage>(
          `/messages/${encodeURIComponent(d.message.id)}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Date`
        );
        return mapRawToSummary(msg, d.id);
      })
    );
    return details;
  },

  async getMessage(id: string): Promise<GmailMessageDetail> {
    const raw = await gmailFetch<RawGmailMessage>(`/messages/${encodeURIComponent(id)}?format=full`);
    const summary = mapRawToSummary(raw);
    const headers = raw.payload?.headers;
    return {
      ...summary,
      bodyText: extractReadableBody(raw.payload) || raw.snippet || '(Empty message body)',
      messageIdHeader: getHeader(headers, 'Message-ID') || undefined,
    };
  },

  async sendEmail(draft: GmailComposeDraft): Promise<{ id: string; threadId: string }> {
    const raw = buildRawMimeEmail(draft);
    return gmailFetch<{ id: string; threadId: string }>('/messages/send', {
      method: 'POST',
      body: JSON.stringify({
        raw,
        ...(draft.threadId ? { threadId: draft.threadId } : {}),
      }),
    });
  },

  async createDraft(draft: GmailComposeDraft): Promise<{ id: string }> {
    const raw = buildRawMimeEmail(draft);
    return gmailFetch<{ id: string }>('/drafts', {
      method: 'POST',
      body: JSON.stringify({
        message: {
          raw,
          ...(draft.threadId ? { threadId: draft.threadId } : {}),
        },
      }),
    });
  },

  async markRead(id: string, read: boolean): Promise<void> {
    await gmailFetch(`/messages/${encodeURIComponent(id)}/modify`, {
      method: 'POST',
      body: JSON.stringify(
        read ? { removeLabelIds: ['UNREAD'] } : { addLabelIds: ['UNREAD'] }
      ),
    });
  },

  async trashMessage(id: string): Promise<void> {
    await gmailFetch(`/messages/${encodeURIComponent(id)}/trash`, {
      method: 'POST',
    });
  },
};
