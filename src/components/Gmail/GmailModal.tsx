import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileEdit,
  Inbox,
  LogOut,
  Mail,
  RefreshCw,
  Reply,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { apiClient } from '../../services/apiClient.ts';
import {
  GmailAuthError,
  gmailClient,
  isValidEmailAddressList,
} from '../../services/gmailClient.ts';
import type {
  GmailFolderTab,
  GmailMessageDetail,
  GmailMessageSummary,
} from '../../types/faiza.ts';
import { GoogleSignInButton } from '../Auth/GoogleSignInButton.tsx';

type PendingConfirmation =
  | { kind: 'send' }
  | { kind: 'draft' }
  | { kind: 'trash'; message: GmailMessageSummary };

export const GmailModal: React.FC = () => {
  const {
    gmailModalOpen,
    setGmailModalOpen,
    gmailTab,
    setGmailTab,
    gmailDraftSeed,
    setGmailDraftSeed,
    gmailSearchSeed,
    gmailConnected,
    gmailModifyGranted,
    connectGmail,
    disconnectGmail,
    authError,
  } = useFaiza();

  // Compose state
  const [to, setTo] = useState('');
  const [cc, setCc] = useState('');
  const [bcc, setBcc] = useState('');
  const [showCcBcc, setShowCcBcc] = useState(false);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [threadId, setThreadId] = useState<string | undefined>(undefined);
  const [replyToMessageId, setReplyToMessageId] = useState<string | undefined>(undefined);

  // AI email writer state
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiTone, setAiTone] = useState<'Natural' | 'Professional' | 'Friendly' | 'Concise'>('Natural');
  const [generatingAi, setGeneratingAi] = useState(false);

  // Mailbox state
  const [searchQuery, setSearchQuery] = useState('');
  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [selectedMsg, setSelectedMsg] = useState<GmailMessageDetail | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState(false);
  const [gmailEmail, setGmailEmail] = useState<string | null>(null);

  // Confirmation & action feedback state
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [needsModifyPrompt, setNeedsModifyPrompt] = useState(false);
  const [showChecklist, setShowChecklist] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Sync draft seed when FAIZA AI prepares an email
  useEffect(() => {
    if (!gmailDraftSeed) return;
    setTo(gmailDraftSeed.to || '');
    setCc(gmailDraftSeed.cc || '');
    setBcc(gmailDraftSeed.bcc || '');
    setShowCcBcc(Boolean(gmailDraftSeed.cc || gmailDraftSeed.bcc));
    setSubject(gmailDraftSeed.subject || '');
    setBody(gmailDraftSeed.body || '');
    setThreadId(gmailDraftSeed.threadId);
    setReplyToMessageId(gmailDraftSeed.replyToMessageId);
    setNotice({
      ok: true,
      text: 'FAIZA prepared this email draft. Review it below and click Review & Send to confirm.',
    });
    setGmailDraftSeed(null);
  }, [gmailDraftSeed, setGmailDraftSeed]);

  useEffect(() => {
    if (gmailSearchSeed) setSearchQuery(gmailSearchSeed);
  }, [gmailSearchSeed]);

  const loadFolder = useCallback(
    async (tab: GmailFolderTab, queryOverride?: string) => {
      if (!gmailConnected || tab === 'compose') return;
      setLoadingList(true);
      setNotice(null);
      try {
        if (!gmailEmail) {
          const prof = await gmailClient.getProfile().catch(() => null);
          if (prof?.emailAddress) setGmailEmail(prof.emailAddress);
        }
        const q = queryOverride ?? searchQuery;
        const rows =
          tab === 'drafts'
            ? await gmailClient.listDrafts(15)
            : await gmailClient.listMessages(tab === 'sent' ? 'SENT' : 'INBOX', q, 15);
        setMessages(rows);
      } catch (err) {
        if (err instanceof GmailAuthError) {
          setNotice({ ok: false, text: err.message });
        } else {
          setNotice({
            ok: false,
            text: err instanceof Error ? err.message : 'Unable to load Gmail messages.',
          });
        }
      } finally {
        setLoadingList(false);
      }
    },
    [gmailConnected, gmailEmail, searchQuery]
  );

  useEffect(() => {
    if (gmailModalOpen && gmailConnected && gmailTab !== 'compose') {
      void loadFolder(gmailTab);
    }
  }, [gmailModalOpen, gmailConnected, gmailTab, loadFolder]);

  useEffect(() => {
    if (gmailModalOpen && authError) {
      setNotice({ ok: false, text: authError });
    }
  }, [authError, gmailModalOpen]);

  if (!gmailModalOpen) return null;

  const close = () => {
    setPendingConfirm(null);
    setGmailModalOpen(false);
  };

  const handleConnect = async (includeModify = false) => {
    setConnecting(true);
    setNotice(null);
    try {
      const ok = await connectGmail({ includeModify });
      if (ok) {
        setNeedsModifyPrompt(false);
        const prof = await gmailClient.getProfile().catch(() => null);
        if (prof?.emailAddress) setGmailEmail(prof.emailAddress);
        setNotice({
          ok: true,
          text: includeModify
            ? 'Gmail connected with full inbox management (gmail.modify) enabled.'
            : 'Gmail connected with least-privilege permissions (read, draft & send).',
        });
        if (gmailTab !== 'compose') {
          void loadFolder(gmailTab);
        }
      } else {
        setNotice({
          ok: false,
          text: 'Could not connect Gmail. Please verify popup permissions and try again.',
        });
      }
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to connect Gmail right now.',
      });
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    setNotice(null);
    try {
      await disconnectGmail();
      setGmailEmail(null);
      setMessages([]);
      setSelectedMsg(null);
      setNeedsModifyPrompt(false);
      setNotice({ ok: true, text: 'Gmail access token revoked and disconnected.' });
    } finally {
      setDisconnecting(false);
    }
  };

  const handleAiGenerateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim() && !selectedMsg) return;
    setGeneratingAi(true);
    setNotice(null);
    try {
      const res = await apiClient.generateAiEmailDraft({
        instruction: aiPrompt.trim() || `Write a helpful reply to ${selectedMsg?.from || 'this email'}.`,
        recipient: to.trim() || undefined,
        tone: aiTone,
        replyToSubject: selectedMsg?.subject,
        replyToFrom: selectedMsg?.from,
        replyToBody: selectedMsg?.bodyText,
      });
      if (res.subject) setSubject(res.subject);
      if (res.body) setBody(res.body);
      setNotice({
        ok: true,
        text: 'FAIZA AI drafted the subject and message body. Review before sending.',
      });
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Could not draft email with AI.',
      });
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleOpenMessage = async (summary: GmailMessageSummary) => {
    setLoadingMsg(true);
    setNotice(null);
    try {
      const detail = await gmailClient.getMessage(summary.id);
      setSelectedMsg(detail);
      if (summary.unread && gmailModifyGranted) {
        await gmailClient.markRead(summary.id, true).catch(() => {});
        setMessages((prev) => prev.map((m) => (m.id === summary.id ? { ...m, unread: false } : m)));
      }
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to read email.',
      });
    } finally {
      setLoadingMsg(false);
    }
  };

  const handleStartReply = (detail: GmailMessageDetail) => {
    const emailMatch = detail.from.match(/<([^>]+)>/);
    const replyToAddr = emailMatch ? emailMatch[1] : detail.from;
    setTo(replyToAddr);
    setSubject(detail.subject.startsWith('Re:') ? detail.subject : `Re: ${detail.subject}`);
    setBody('');
    setThreadId(detail.threadId);
    setReplyToMessageId(detail.messageIdHeader);
    setAiPrompt(`Write a polite reply to ${replyToAddr}`);
    setGmailTab('compose');
  };

  const requestSendConfirmation = () => {
    setNotice(null);
    if (!isValidEmailAddressList(to)) {
      setNotice({
        ok: false,
        text: 'Please enter a valid recipient email address (e.g. name@example.com).',
      });
      return;
    }
    if (cc.trim() && !isValidEmailAddressList(cc)) {
      setNotice({ ok: false, text: 'One or more CC email addresses look invalid.' });
      return;
    }
    if (bcc.trim() && !isValidEmailAddressList(bcc)) {
      setNotice({ ok: false, text: 'One or more BCC email addresses look invalid.' });
      return;
    }
    if (!subject.trim() || !body.trim()) {
      setNotice({ ok: false, text: 'Please fill in both Subject and Message body.' });
      return;
    }
    if (!gmailConnected) {
      setNotice({
        ok: false,
        text: 'Connect your Google account below to send this email through Gmail.',
      });
      return;
    }
    setPendingConfirm({ kind: 'send' });
  };

  const requestDraftConfirmation = () => {
    setNotice(null);
    if (!isValidEmailAddressList(to)) {
      setNotice({ ok: false, text: 'Please enter a valid recipient email address first.' });
      return;
    }
    if (!gmailConnected) {
      setNotice({ ok: false, text: 'Connect your Google account below to save a Gmail draft.' });
      return;
    }
    setPendingConfirm({ kind: 'draft' });
  };

  const executeConfirmedAction = async () => {
    if (!pendingConfirm) return;
    setSubmitting(true);
    setNotice(null);
    try {
      if (pendingConfirm.kind === 'send') {
        await gmailClient.sendEmail({
          to: to.trim(),
          cc: cc.trim() || undefined,
          bcc: bcc.trim() || undefined,
          subject: subject.trim(),
          body,
          threadId,
          replyToMessageId,
        });
        const sentTo = to.trim();
        setTo('');
        setCc('');
        setBcc('');
        setSubject('');
        setBody('');
        setThreadId(undefined);
        setReplyToMessageId(undefined);
        setAiPrompt('');
        setPendingConfirm(null);
        setNotice({ ok: true, text: `Email sent successfully to ${sentTo}.` });
      } else if (pendingConfirm.kind === 'draft') {
        await gmailClient.createDraft({
          to: to.trim(),
          cc: cc.trim() || undefined,
          bcc: bcc.trim() || undefined,
          subject: subject.trim() || '(No Subject)',
          body,
          threadId,
          replyToMessageId,
        });
        setPendingConfirm(null);
        setNotice({ ok: true, text: 'Saved email to your Gmail Drafts.' });
      } else if (pendingConfirm.kind === 'trash') {
        const target = pendingConfirm.message;
        await gmailClient.trashMessage(target.id);
        setMessages((prev) => prev.filter((m) => m.id !== target.id));
        if (selectedMsg?.id === target.id) setSelectedMsg(null);
        setPendingConfirm(null);
        setNotice({ ok: true, text: `Moved "${target.subject}" to Gmail Trash.` });
      }
    } catch (err) {
      setPendingConfirm(null);
      if (err instanceof GmailAuthError && err.needsModifyUpgrade) {
        setNeedsModifyPrompt(true);
      }
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Gmail action failed.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="FAIZA Gmail Assistant"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-md"
      onClick={close}
    >
      <div
        className="relative w-full max-w-4xl max-h-[90dvh] rounded-2xl border border-[#77DDF7]/40 bg-[#0A1020] text-[#EAF0FA] shadow-[0_0_55px_rgba(119,221,247,0.22)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 bg-[#070B16] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#77DDF7]/25 to-[#B78CFF]/25 border border-[#77DDF7]/40 flex items-center justify-center">
              <Mail className="w-4 h-4 text-[#77DDF7]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold tracking-wide">
                FAIZA Gmail Assistant
              </h2>
              <p className="text-xs text-[#8E9BB2] font-mono">
                {gmailConnected
                  ? gmailEmail
                    ? `Connected · ${gmailEmail}`
                    : 'Connected · Ready to compose & send'
                  : 'Connect Google to read, draft & send emails'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {gmailConnected ? (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-mono text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{gmailModifyGranted ? 'Gmail Full' : 'Gmail Basic'}</span>
                </span>
                <button
                  type="button"
                  disabled={connecting || disconnecting}
                  onClick={() => void handleConnect(gmailModifyGranted)}
                  className="px-2.5 py-1 rounded-lg border border-white/15 text-[11px] text-[#8E9BB2] hover:text-white hover:border-[#77DDF7]/50 disabled:opacity-50"
                >
                  {connecting ? 'Switching...' : 'Switch'}
                </button>
                <button
                  type="button"
                  disabled={connecting || disconnecting}
                  onClick={() => void handleDisconnect()}
                  title="Revoke Gmail OAuth token & disconnect"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-500/35 text-[11px] text-rose-300 hover:bg-rose-500/10 disabled:opacity-50"
                >
                  <LogOut className="w-3 h-3" />
                  <span>{disconnecting ? 'Revoking...' : 'Disconnect'}</span>
                </button>
              </div>
            ) : (
              <GoogleSignInButton
                onClick={() => void handleConnect(false)}
                disabled={connecting}
                label={connecting ? 'Connecting...' : 'Connect Gmail'}
                className="py-1.5 px-3 text-xs"
              />
            )}
            <button
              type="button"
              onClick={close}
              aria-label="Close Gmail window"
              className="p-2 rounded-lg text-[#8E9BB2] hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Folder Tabs */}
        <div className="px-5 py-2.5 border-b border-white/10 bg-[#080D1B] flex items-center gap-2 overflow-x-auto shrink-0">
          {(
            [
              { id: 'compose', label: 'Compose with AI', icon: FileEdit },
              { id: 'inbox', label: 'Inbox', icon: Inbox },
              { id: 'drafts', label: 'Drafts', icon: Mail },
              { id: 'sent', label: 'Sent', icon: Send },
            ] as Array<{ id: GmailFolderTab; label: string; icon: React.ComponentType<{ className?: string }> }>
          ).map((t) => {
            const Icon = t.icon;
            const active = gmailTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setGmailTab(t.id);
                  setSelectedMsg(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#17112A] border border-[#77DDF7]/50 text-[#EAF0FA]'
                    : 'text-[#8E9BB2] hover:text-white border border-transparent hover:bg-white/5'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#77DDF7]' : ''}`} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Notice Banner */}
        {notice && (
          <div
            className={`mx-5 mt-3 p-3 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-3 shrink-0 ${
              notice.ok
                ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
            }`}
          >
            <span className="flex-1 min-w-[200px]">{notice.text}</span>
            <div className="flex items-center gap-2 shrink-0">
              {needsModifyPrompt && (
                <button
                  type="button"
                  disabled={connecting}
                  onClick={() => void handleConnect(true)}
                  className="px-3 py-1 rounded-lg bg-[#77DDF7] text-[#070911] font-semibold text-[11px] disabled:opacity-50"
                >
                  {connecting ? 'Granting...' : 'Grant Trash/Mark-Read'}
                </button>
              )}
              <button type="button" onClick={() => setNotice(null)} className="underline">
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {!gmailConnected && (
            <div className="p-4 rounded-xl bg-[#070911] border border-[#B78CFF]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-white">Authorize Gmail Access (Least-Privilege)</p>
                <p className="text-xs text-[#8E9BB2]">
                  Requests only read, draft, and send permissions initially. Advanced mailbox modify access (Trash / Mark Read) is only requested if you use those actions.
                </p>
              </div>
              <GoogleSignInButton
                onClick={() => void handleConnect(false)}
                disabled={connecting}
                label={connecting ? 'Connecting...' : 'Sign in with Google'}
                className="shrink-0"
              />
            </div>
          )}

          {gmailTab === 'compose' && (
            <div className="space-y-4">
              {/* FAIZA AI Email Writer */}
              <form
                onSubmit={handleAiGenerateDraft}
                className="p-4 rounded-xl bg-[#070911] border border-[#B78CFF]/35 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#B78CFF]">
                    <Sparkles className="w-4 h-4" />
                    <span>Write Email with FAIZA AI (English / Bangla / Banglish)</span>
                  </div>
                  <select
                    value={aiTone}
                    onChange={(e) => setAiTone(e.target.value as typeof aiTone)}
                    className="px-2.5 py-1 rounded-lg bg-[#0C1220] border border-white/15 text-xs"
                  >
                    <option value="Natural">Natural Tone</option>
                    <option value="Professional">Professional</option>
                    <option value="Friendly">Friendly</option>
                    <option value="Concise">Concise</option>
                  </select>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Tell FAIZA what to write (e.g. Request 2 days leave from my manager, or invite friend to dinner)..."
                    className="flex-1 px-3.5 py-2 rounded-xl bg-[#0C1220] border border-white/15 text-xs focus:outline-none focus:border-[#77DDF7]"
                  />
                  <button
                    type="submit"
                    disabled={generatingAi || (!aiPrompt.trim() && !selectedMsg)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] disabled:opacity-45 shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{generatingAi ? 'Writing...' : 'Generate Draft'}</span>
                  </button>
                </div>
              </form>

              {/* Email Form */}
              <div className="p-4 rounded-xl bg-[#070911] border border-white/10 space-y-3 text-xs">
                <div className="flex items-center gap-2">
                  <label className="w-16 font-mono text-[#8E9BB2] shrink-0">To</label>
                  <input
                    type="text"
                    value={to}
                    onChange={(e) => setTo(e.target.value)}
                    placeholder="recipient@example.com (comma-separated for multiple)"
                    className="flex-1 px-3 py-2 rounded-lg bg-[#0C1220] border border-white/15 text-sm focus:outline-none focus:border-[#77DDF7]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCcBcc((v) => !v)}
                    className="px-2.5 py-2 rounded-lg border border-white/10 text-[11px] text-[#8E9BB2] hover:text-white shrink-0"
                  >
                    {showCcBcc ? 'Hide Cc/Bcc' : 'Cc / Bcc'}
                  </button>
                </div>

                {showCcBcc && (
                  <>
                    <div className="flex items-center gap-2">
                      <label className="w-16 font-mono text-[#8E9BB2] shrink-0">Cc</label>
                      <input
                        type="text"
                        value={cc}
                        onChange={(e) => setCc(e.target.value)}
                        placeholder="optional-cc@example.com"
                        className="flex-1 px-3 py-2 rounded-lg bg-[#0C1220] border border-white/15 text-xs focus:outline-none focus:border-[#77DDF7]"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="w-16 font-mono text-[#8E9BB2] shrink-0">Bcc</label>
                      <input
                        type="text"
                        value={bcc}
                        onChange={(e) => setBcc(e.target.value)}
                        placeholder="optional-bcc@example.com"
                        className="flex-1 px-3 py-2 rounded-lg bg-[#0C1220] border border-white/15 text-xs focus:outline-none focus:border-[#77DDF7]"
                      />
                    </div>
                  </>
                )}

                <div className="flex items-center gap-2">
                  <label className="w-16 font-mono text-[#8E9BB2] shrink-0">Subject</label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Email subject line"
                    className="flex-1 px-3 py-2 rounded-lg bg-[#0C1220] border border-white/15 text-sm focus:outline-none focus:border-[#77DDF7]"
                  />
                </div>

                <div className="pt-1">
                  <textarea
                    rows={9}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="Write your email message here, or use FAIZA AI above to compose it for you..."
                    className="w-full p-3.5 rounded-xl bg-[#0C1220] border border-white/15 text-sm leading-relaxed focus:outline-none focus:border-[#77DDF7]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={requestDraftConfirmation}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/15 text-xs hover:border-[#B78CFF]/60"
                  >
                    <FileEdit className="w-3.5 h-3.5 text-[#B78CFF]" />
                    <span>Save to Drafts</span>
                  </button>

                  <button
                    type="button"
                    onClick={requestSendConfirmation}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911]"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Review &amp; Send Email</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {gmailTab !== 'compose' && gmailConnected && (
            <div className="space-y-4">
              {/* Search & Refresh */}
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8E9BB2]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void loadFolder(gmailTab, searchQuery);
                    }}
                    placeholder="Search Gmail (e.g. from:alex@example.com or subject:meeting)..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#070911] border border-white/15 text-xs focus:outline-none focus:border-[#77DDF7]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void loadFolder(gmailTab, searchQuery)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/15 text-xs hover:border-[#77DDF7]/60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>

              {/* Message List + Reader */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-5 rounded-xl border border-white/10 bg-[#070911] divide-y divide-white/10 max-h-[420px] overflow-y-auto">
                  {loadingList ? (
                    <p className="p-6 text-center text-xs font-mono text-[#8E9BB2]">
                      Loading {gmailTab}...
                    </p>
                  ) : messages.length === 0 ? (
                    <p className="p-6 text-center text-xs text-[#8E9BB2]">
                      No emails found in {gmailTab}.
                    </p>
                  ) : (
                    messages.map((m) => (
                      <div
                        key={m.id}
                        className={`p-3 flex items-start justify-between gap-2 transition-colors ${
                          selectedMsg?.id === m.id ? 'bg-[#17112A]' : 'hover:bg-white/5'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => void handleOpenMessage(m)}
                          className="min-w-0 flex-1 text-left space-y-0.5"
                        >
                          <p
                            className={`text-xs truncate ${
                              m.unread ? 'font-bold text-[#77DDF7]' : 'font-medium text-white'
                            }`}
                          >
                            {m.subject}
                          </p>
                          <p className="text-[11px] text-[#8E9BB2] truncate">
                            {gmailTab === 'sent' ? `To: ${m.to}` : m.from}
                          </p>
                          <p className="text-[11px] text-[#7D8BA8] line-clamp-1">{m.snippet}</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingConfirm({ kind: 'trash', message: m })}
                          title="Move to Trash"
                          className="p-1.5 rounded-lg text-rose-400/80 hover:text-rose-300 hover:bg-rose-500/10 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <div className="md:col-span-7 rounded-xl border border-white/10 bg-[#070911] p-4 max-h-[420px] overflow-y-auto">
                  {loadingMsg ? (
                    <p className="text-xs font-mono text-[#8E9BB2]">Loading email content...</p>
                  ) : !selectedMsg ? (
                    <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center text-xs text-[#8E9BB2] space-y-2">
                      <Mail className="w-6 h-6 text-[#77DDF7]/60" />
                      <p>Select an email on the left to read or reply with FAIZA AI.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="border-b border-white/10 pb-3 flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <h3 className="text-sm font-semibold text-white">{selectedMsg.subject}</h3>
                          <p className="text-xs text-[#77DDF7] break-all">From: {selectedMsg.from}</p>
                          {selectedMsg.to && (
                            <p className="text-[11px] text-[#8E9BB2] break-all">
                              To: {selectedMsg.to}
                            </p>
                          )}
                          {selectedMsg.date && (
                            <p className="font-mono text-[10px] text-[#7D8BA8]">{selectedMsg.date}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleStartReply(selectedMsg)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#17112A] border border-[#77DDF7]/45 text-[#77DDF7]"
                          >
                            <Reply className="w-3.5 h-3.5" />
                            <span>Reply with AI</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingConfirm({ kind: 'trash', message: selectedMsg })}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border border-rose-500/35 text-rose-300 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Trash</span>
                          </button>
                        </div>
                      </div>

                      <pre className="whitespace-pre-wrap font-sans text-xs text-[#DCE6FA] leading-relaxed">
                        {selectedMsg.bodyText}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* OAuth 403 & Privacy Verification Footer */}
          <div className="rounded-xl border border-white/10 bg-[#070911]/80 p-3 text-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowChecklist((v) => !v)}
                className="inline-flex items-center gap-1.5 text-[#8E9BB2] hover:text-[#77DDF7] font-medium"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#B78CFF]" />
                <span>OAuth 403 &amp; Verification Checklist</span>
                {showChecklist ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
              <a
                href="/privacy"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[#77DDF7] hover:underline font-mono text-[11px]"
              >
                <span>Privacy Policy</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            {showChecklist && (
              <div className="pt-2 border-t border-white/10 text-[11px] text-[#9AA8C7] space-y-1.5 leading-relaxed">
                <p className="flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                  <span>
                    If Google displays <strong>403 access_denied</strong> during Testing mode, open
                    Google Cloud Console → <strong>Google Auth platform → Audience</strong> and add
                    your Gmail under <strong>Test users</strong>.
                  </span>
                </p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    Least-privilege baseline requests only <code>gmail.readonly</code>,{' '}
                    <code>gmail.compose</code>, and <code>gmail.send</code>.
                  </li>
                  <li>
                    <code>gmail.modify</code> is requested only when upgrading for Trash / Mark-Read.
                  </li>
                  <li>
                    Authorized domains in Firebase Console and OAuth Redirect URIs must include your
                    active FAIZA server domain.
                  </li>
                  <li>
                    Clicking <strong>Disconnect</strong> immediately clears memory and calls Google
                    OAuth token revocation.
                  </li>
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* MANDATORY EXPLICIT CONFIRMATION MODAL FOR SEND / DRAFT / TRASH */}
        {pendingConfirm && (
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label="Confirm Gmail Action"
            className="absolute inset-0 z-20 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs"
          >
            <div className="w-full max-w-md rounded-2xl border border-[#77DDF7]/50 bg-[#0C1220] p-5 space-y-4 text-xs shadow-2xl">
              <h3 className="font-display text-base font-semibold text-white">
                {pendingConfirm.kind === 'send' && 'Confirm Sending Email'}
                {pendingConfirm.kind === 'draft' && 'Confirm Saving Draft'}
                {pendingConfirm.kind === 'trash' && 'Move Email to Trash?'}
              </h3>

              {pendingConfirm.kind === 'send' && (
                <div className="space-y-2 text-[#CBD5EA]">
                  <p>
                    Are you sure you want to send this email from your Gmail account?
                  </p>
                  <div className="p-3 rounded-xl bg-[#070911] border border-white/10 space-y-1 font-mono text-[11px]">
                    <p>
                      <span className="text-[#8E9BB2]">To:</span>{' '}
                      <span className="text-[#77DDF7]">{to}</span>
                    </p>
                    {cc.trim() && (
                      <p>
                        <span className="text-[#8E9BB2]">Cc:</span> {cc}
                      </p>
                    )}
                    {bcc.trim() && (
                      <p>
                        <span className="text-[#8E9BB2]">Bcc:</span> {bcc}
                      </p>
                    )}
                    <p>
                      <span className="text-[#8E9BB2]">Subject:</span> {subject}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#070911] border border-white/10 max-h-36 overflow-y-auto whitespace-pre-wrap text-[11px] text-[#DCE6FA]">
                    {body}
                  </div>
                </div>
              )}

              {pendingConfirm.kind === 'draft' && (
                <p className="text-[#CBD5EA]">
                  Save draft email to <strong className="text-[#77DDF7]">{to}</strong> with subject &ldquo;
                  {subject || '(No Subject)'}&rdquo; into your Gmail Drafts?
                </p>
              )}

              {pendingConfirm.kind === 'trash' && (
                <p className="text-[#CBD5EA]">
                  Move the email &ldquo;<strong>{pendingConfirm.message.subject}</strong>&rdquo; from{' '}
                  {pendingConfirm.message.from} to Gmail Trash?
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setPendingConfirm(null)}
                  className="px-4 py-2 rounded-xl border border-white/15 text-[#8E9BB2] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void executeConfirmedAction()}
                  className={`px-4 py-2 rounded-xl font-semibold ${
                    pendingConfirm.kind === 'trash'
                      ? 'bg-rose-500 text-white'
                      : 'bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911]'
                  }`}
                >
                  {submitting
                    ? 'Processing...'
                    : pendingConfirm.kind === 'send'
                      ? 'Confirm & Send'
                      : pendingConfirm.kind === 'draft'
                        ? 'Confirm Save Draft'
                        : 'Confirm Move to Trash'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
