import React, { useRef, useState } from 'react';
import { Building2, Check, Loader2, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { auth } from '../../lib/firebase.ts';
import { getDeviceHeaders } from '../../services/deviceClient.ts';
import { resolveApiUrl } from '../../utils/nativeRuntime.ts';
import { safeParseJsonResponse } from '../../utils/safeJson.ts';
import type { NewsBrandProfile } from '../../types/creativeCatalog.ts';
import { saveNewsBrandProfile } from '../../services/newsCardStudio/newsV2Catalog.ts';

interface BrandIdentityPanelProps {
  open: boolean;
  profile: NewsBrandProfile;
  onClose: () => void;
  onChange: (next: NewsBrandProfile) => void;
  onApplyNow: (profile: NewsBrandProfile) => void;
}

const BRAND_FONTS: NewsBrandProfile['brandFont'][] = [
  'Hind Siliguri',
  'Noto Serif Bengali',
  'Anek Bangla',
  'Tiro Bangla',
  'Baloo Da 2',
  'Noto Sans Bengali',
];

export const BrandIdentityPanel: React.FC<BrandIdentityPanelProps> = ({
  open,
  profile,
  onClose,
  onChange,
  onApplyNow,
}) => {
  const [draft, setDraft] = useState<NewsBrandProfile>(profile);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const update = <K extends keyof NewsBrandProfile>(key: K, value: NewsBrandProfile[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleLogoUpload = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      setStatusMsg('Logo must be under 1.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        update('logoDataUrl', reader.result);
        setStatusMsg('Logo loaded.');
      }
    };
    reader.readAsDataURL(file);
    ev.target.value = '';
  };

  const handleSave = async (applyToCurrent: boolean) => {
    setSaving(true);
    setStatusMsg(null);
    const savedLocal = saveNewsBrandProfile(draft);
    onChange(savedLocal);
    if (applyToCurrent) {
      onApplyNow(savedLocal);
    }
    try {
      const user = auth.currentUser;
      if (user) {
        const token = await user.getIdToken();
        const res = await fetch(resolveApiUrl('/api/creative-catalog/brand-profile'), {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            ...getDeviceHeaders(user.uid),
          },
          body: JSON.stringify({ profile: savedLocal }),
        });
        if (res.ok) {
          const json = await safeParseJsonResponse<{ persisted?: boolean }>(
            res,
            'Brand profile API'
          );
          setStatusMsg(
            json.persisted
              ? applyToCurrent
                ? 'Brand saved to cloud & applied!'
                : 'Brand saved to cloud!'
              : 'Brand saved locally on this device.'
          );
        } else {
          setStatusMsg('Saved locally (cloud sync unavailable).');
        }
      } else {
        setStatusMsg(applyToCurrent ? 'Saved locally & applied!' : 'Brand saved locally.');
      }
    } catch {
      setStatusMsg('Saved locally (offline).');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex w-full max-w-lg max-h-[90dvh] flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-white/15 bg-[#080d14] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-400/30">
              <Building2 className="h-4 w-4 text-emerald-300" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">News Brand Identity</h2>
              <p className="text-[11px] text-slate-400">Reuse across all 200 news templates</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close brand panel"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4 text-xs">
          {/* Logo upload */}
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-black/40">
              {draft.logoDataUrl ? (
                <img src={draft.logoDataUrl} alt="Brand logo" className="h-full w-full object-contain" />
              ) : (
                <Building2 className="h-6 w-6 text-slate-500" />
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-1">
              <div className="font-semibold text-white">Organization Logo</div>
              <div className="flex items-center gap-2">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/10 cursor-pointer"
                >
                  <Upload className="h-3 w-3" />
                  Upload Logo
                </button>
                {draft.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => update('logoDataUrl', null)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-1.5 text-[11px] text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Organization / Portal Name</span>
              <input
                type="text"
                value={draft.organizationName}
                onChange={(e) => update('organizationName', e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0d141d] px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Tagline / Slogan</span>
              <input
                type="text"
                value={draft.tagline}
                onChange={(e) => update('tagline', e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0d141d] px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Website URL</span>
              <input
                type="text"
                value={draft.websiteUrl}
                onChange={(e) => update('websiteUrl', e.target.value)}
                placeholder="news.example.com"
                className="w-full rounded-xl border border-white/10 bg-[#0d141d] px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Facebook Page</span>
              <input
                type="text"
                value={draft.facebookPage}
                onChange={(e) => update('facebookPage', e.target.value)}
                placeholder="fb.com/yourpage"
                className="w-full rounded-xl border border-white/10 bg-[#0d141d] px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Primary Color</span>
              <input
                type="color"
                value={draft.primaryColor}
                onChange={(e) => update('primaryColor', e.target.value)}
                className="h-9 w-full cursor-pointer rounded-lg border border-white/15 bg-transparent"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Secondary Color</span>
              <input
                type="color"
                value={draft.secondaryColor}
                onChange={(e) => update('secondaryColor', e.target.value)}
                className="h-9 w-full cursor-pointer rounded-lg border border-white/15 bg-transparent"
              />
            </label>
            <label className="space-y-1 col-span-2">
              <span className="text-[11px] text-slate-400">Brand Font</span>
              <select
                value={draft.brandFont}
                onChange={(e) => update('brandFont', e.target.value as NewsBrandProfile['brandFont'])}
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0d141d] px-2.5 text-xs text-white outline-none"
              >
                {BRAND_FONTS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Footer Style</span>
              <select
                value={draft.footerStyle}
                onChange={(e) =>
                  update('footerStyle', e.target.value as NewsBrandProfile['footerStyle'])
                }
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0d141d] px-2.5 text-xs text-white outline-none"
              >
                <option value="bar">Solid Footer Bar</option>
                <option value="split">Primary Accent Band</option>
                <option value="minimal">Minimal Website Only</option>
                <option value="bordered">Bordered Classic</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Watermark Text (optional)</span>
              <input
                type="text"
                value={draft.watermarkText}
                onChange={(e) => update('watermarkText', e.target.value)}
                placeholder="@faizanews"
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0d141d] px-3 text-xs text-white outline-none focus:border-emerald-400"
              />
            </label>
          </div>

          <label className="flex items-center justify-between rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 cursor-pointer">
            <div>
              <div className="font-semibold text-emerald-200">Auto-apply on template select</div>
              <div className="text-[10px] text-emerald-300/75">
                Automatically stamps your brand name, colors, font & footer
              </div>
            </div>
            <input
              type="checkbox"
              checked={draft.autoApply}
              onChange={(e) => update('autoApply', e.target.checked)}
              className="h-4 w-4 accent-emerald-400"
            />
          </label>

          {statusMsg && (
            <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-200 flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 shrink-0" />
              {statusMsg}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/10 bg-[#060a10] px-5 py-3.5 shrink-0">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            Save Brand
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#22FF88] to-[#00D9FF] px-4 py-2 text-xs font-bold text-[#05070B] cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Save & Apply To Card
          </button>
        </div>
      </div>
    </div>
  );
};
