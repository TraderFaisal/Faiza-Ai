import React, { useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { apiClient } from '../../services/apiClient.ts';
import type { PlanLimits, SubscriptionPlan } from '../../types/faiza.ts';

function formatMoney(cents: number, currency = 'USD'): string {
  if (cents <= 0) return 'Free';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

const DEFAULT_NEW_LIMITS: PlanLimits = {
  dailyMessages: 250,
  dailyVoiceMinutes: 120,
  maxMemories: 150,
  allowedModelTier: 'SMART',
  voiceLiveAccess: true,
  youtubeCommands: true,
  advancedTools: true,
  experimentalFeatures: false,
  priorityProcessing: false,
  customPersonality: true,
};

export const AdminPlansTab: React.FC<{
  plans: SubscriptionPlan[];
  onRefresh: () => Promise<void>;
}> = ({ plans, onRefresh }) => {
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlan | null>(null);
  const [creatingNew, setCreatingNew] = useState(false);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [priceUsd, setPriceUsd] = useState('29');
  const [badge, setBadge] = useState('');
  const [color, setColor] = useState('#77DDF7');
  const [displayOrder, setDisplayOrder] = useState(4);
  const [isActive, setIsActive] = useState(true);
  const [isPublic, setIsPublic] = useState(true);
  const [lifetimeAvailable, setLifetimeAvailable] = useState(true);
  const [limits, setLimits] = useState<PlanLimits>(DEFAULT_NEW_LIMITS);
  const [features, setFeatures] = useState<Array<{ featureKey?: string; label: string; enabled: boolean }>>([]);
  const [newFeatureLabel, setNewFeatureLabel] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const openEditor = (plan: SubscriptionPlan) => {
    setCreatingNew(false);
    setEditingPlan(plan);
    setCode(plan.code);
    setName(plan.name);
    setDescription(plan.description);
    setPriceUsd((plan.priceCents / 100).toFixed(plan.priceCents % 100 === 0 ? 0 : 2));
    setBadge(plan.badge);
    setColor(plan.color);
    setDisplayOrder(plan.displayOrder);
    setIsActive(plan.isActive);
    setIsPublic(plan.isPublic);
    setLifetimeAvailable(plan.lifetimeAvailable);
    setLimits({ ...plan.limits });
    setFeatures(plan.features.map((f) => ({ featureKey: f.featureKey, label: f.label, enabled: f.enabled })));
    setMessage(null);
  };

  const openCreate = () => {
    setEditingPlan(null);
    setCreatingNew(true);
    setCode('');
    setName('');
    setDescription('');
    setPriceUsd('49');
    setBadge('Lifetime VIP');
    setColor('#77DDF7');
    setDisplayOrder(plans.length + 1);
    setIsActive(true);
    setIsPublic(true);
    setLifetimeAvailable(true);
    setLimits({ ...DEFAULT_NEW_LIMITS });
    setFeatures([
      { featureKey: 'lifetime', label: 'One-time payment · Lifetime access', enabled: true },
      { featureKey: 'voice', label: 'Full Gemini Live Voice access', enabled: true },
    ]);
    setMessage(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const priceCents = Math.max(0, Math.round((Number(priceUsd) || 0) * 100));
      if (creatingNew) {
        await apiClient.createAdminPlan({
          code: code.trim().toUpperCase(),
          name: name.trim(),
          description: description.trim(),
          priceCents,
          badge: badge.trim(),
          color,
          displayOrder,
          isActive,
          isPublic,
          lifetimeAvailable,
          limits,
          features,
        });
        setCreatingNew(false);
        setMessage({ ok: true, text: `Plan ${code.toUpperCase()} created.` });
      } else if (editingPlan) {
        await apiClient.updateAdminPlan(editingPlan.id, {
          name: name.trim(),
          description: description.trim(),
          priceCents,
          badge: badge.trim(),
          color,
          displayOrder,
          isActive,
          isPublic,
          lifetimeAvailable,
          limits,
          features,
        } as never);
        setEditingPlan(null);
        setMessage({ ok: true, text: `Plan ${editingPlan.code} updated.` });
      }
      await onRefresh();
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (plan: SubscriptionPlan) => {
    try {
      await apiClient.deleteAdminPlan(plan.id);
      setMessage({ ok: true, text: `Deleted plan ${plan.code}.` });
      await onRefresh();
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : 'Unable to delete plan.' });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Dynamic Plan &amp; Feature Configuration</h2>
          <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
            Changes apply immediately across pricing, checkout, redeem activation, and backend model/limit gating.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#17112A] border border-[#77DDF7]/50 text-xs font-medium text-[#EAF0FA]"
        >
          <Plus className="w-3.5 h-3.5 text-[#77DDF7]" />
          Create Plan
        </button>
      </div>

      {message && (
        <div
          className={`p-3 rounded-lg border text-xs ${
            message.ok
              ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {plans.map((p) => (
          <div
            key={p.id}
            className="rounded-xl p-5 bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold" style={{ color: p.color }}>
                  {p.code} · {p.badge}
                </span>
                <span className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2]">
                  {p.isActive ? 'ACTIVE' : 'INACTIVE'} · {p.isPublic ? 'PUBLIC' : 'HIDDEN'}
                </span>
              </div>

              <div>
                <h3 className="font-display text-lg font-semibold">{p.name}</h3>
                <p className="font-display text-2xl font-bold tabular-nums mt-1">
                  {formatMoney(p.priceCents, p.currency)}
                </p>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-[#8E9BB2]">{p.description}</p>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-white/10 text-[11px] font-mono space-y-1 text-slate-500 dark:text-[#8E9BB2]">
                <p>Daily Messages: {p.limits.dailyMessages >= 99999 ? 'Unlimited' : p.limits.dailyMessages}</p>
                <p>Memories: {p.limits.maxMemories >= 99999 ? 'Unlimited' : p.limits.maxMemories}</p>
                <p>Model Tier: {p.limits.allowedModelTier}</p>
                <p>
                  Live Voice: {p.limits.voiceLiveAccess ? 'Yes' : 'No'} · YouTube:{' '}
                  {p.limits.youtubeCommands ? 'Yes' : 'No'}
                </p>
              </div>

              <ul className="space-y-1 pt-2 border-t border-slate-200 dark:border-white/10">
                {p.features.slice(0, 5).map((f) => (
                  <li key={f.id} className="flex items-center gap-1.5 text-xs">
                    <Check className="w-3 h-3 text-[#77DDF7] shrink-0" />
                    <span className="truncate">{f.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => openEditor(p)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-white/15 hover:border-[#77DDF7] text-xs font-medium"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit Plan
              </button>
              {!['FREE', 'PLUS', 'PRO'].includes(p.code) && (
                <button
                  type="button"
                  onClick={() => void handleDelete(p)}
                  aria-label="Delete plan"
                  className="p-2 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Create / Edit Modal */}
      {(editingPlan || creatingNew) && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-2xl max-h-[90dvh] faiza-mobile-scroll rounded-xl border border-white/15 bg-[#0C1220] text-[#EAF0FA] p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-lg font-semibold text-white">
                {creatingNew ? 'Create New Plan' : `Edit Plan · ${editingPlan?.code}`}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingPlan(null);
                  setCreatingNew(false);
                }}
                className="p-1.5 rounded-lg text-[#8E9BB2] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#8E9BB2] mb-1">Plan Code</label>
                  <input
                    type="text"
                    value={code}
                    disabled={!creatingNew}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    required
                    placeholder="ENTERPRISE"
                    className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15 font-mono disabled:opacity-55"
                  />
                </div>
                <div>
                  <label className="block text-[#8E9BB2] mb-1">Plan Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15"
                  />
                </div>
                <div>
                  <label className="block text-[#8E9BB2] mb-1">One-Time Price (USD)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={priceUsd}
                    onChange={(e) => setPriceUsd(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#8E9BB2] mb-1">Badge Label</label>
                  <input
                    type="text"
                    value={badge}
                    onChange={(e) => setBadge(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15"
                  />
                </div>
                <div>
                  <label className="block text-[#8E9BB2] mb-1">Accent Color</label>
                  <input
                    type="text"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#8E9BB2] mb-1">Display Order</label>
                  <input
                    type="number"
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#8E9BB2] mb-1">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15"
                />
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-2">
                  <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
                  Active
                </label>
                <label className="inline-flex items-center gap-2">
                  <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
                  Publicly Visible
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={lifetimeAvailable}
                    onChange={(e) => setLifetimeAvailable(e.target.checked)}
                  />
                  Lifetime Mode
                </label>
              </div>

              {/* Limits Grid */}
              <div className="p-4 rounded-lg bg-[#070911] border border-white/10 space-y-3">
                <p className="font-semibold text-[#77DDF7]">Backend Enforcement Limits</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[#8E9BB2] mb-1">Daily Messages</label>
                    <input
                      type="number"
                      value={limits.dailyMessages}
                      onChange={(e) =>
                        setLimits((l) => ({ ...l, dailyMessages: Number(e.target.value) || 0 }))
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-[#0C1220] border border-white/15 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[#8E9BB2] mb-1">Voice Min / Day</label>
                    <input
                      type="number"
                      value={limits.dailyVoiceMinutes}
                      onChange={(e) =>
                        setLimits((l) => ({ ...l, dailyVoiceMinutes: Number(e.target.value) || 0 }))
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-[#0C1220] border border-white/15 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[#8E9BB2] mb-1">Max Memories</label>
                    <input
                      type="number"
                      value={limits.maxMemories}
                      onChange={(e) =>
                        setLimits((l) => ({ ...l, maxMemories: Number(e.target.value) || 0 }))
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-[#0C1220] border border-white/15 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[#8E9BB2] mb-1">Max Model Tier</label>
                    <select
                      value={limits.allowedModelTier}
                      onChange={(e) =>
                        setLimits((l) => ({
                          ...l,
                          allowedModelTier: e.target.value as PlanLimits['allowedModelTier'],
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-[#0C1220] border border-white/15 font-mono"
                    >
                      <option value="FAST">FAST</option>
                      <option value="SMART">SMART</option>
                      <option value="DEEP">DEEP</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                  {(
                    [
                      ['voiceLiveAccess', 'Live Voice Access'],
                      ['youtubeCommands', 'YouTube Commands'],
                      ['advancedTools', 'Advanced Tools'],
                      ['customPersonality', 'Custom Personality'],
                      ['priorityProcessing', 'Priority Processing'],
                      ['experimentalFeatures', 'Experimental Labs'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="inline-flex items-center gap-2 text-[#CBD5EA]">
                      <input
                        type="checkbox"
                        checked={limits[key]}
                        onChange={(e) => setLimits((l) => ({ ...l, [key]: e.target.checked }))}
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </div>

              {/* Dynamic Feature List */}
              <div className="p-4 rounded-lg bg-[#070911] border border-white/10 space-y-2.5">
                <p className="font-semibold text-[#B78CFF]">Plan Marketing Feature Bullets</p>
                <div className="space-y-1.5">
                  {features.map((f, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={f.enabled}
                        onChange={(e) =>
                          setFeatures((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, enabled: e.target.checked } : item))
                          )
                        }
                      />
                      <input
                        type="text"
                        value={f.label}
                        onChange={(e) =>
                          setFeatures((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                          )
                        }
                        className="flex-1 px-2.5 py-1.5 rounded bg-[#0C1220] border border-white/15"
                      />
                      <button
                        type="button"
                        onClick={() => setFeatures((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 text-rose-400 hover:bg-rose-500/10 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={newFeatureLabel}
                    onChange={(e) => setNewFeatureLabel(e.target.value)}
                    placeholder="Add feature bullet..."
                    className="flex-1 px-3 py-1.5 rounded bg-[#0C1220] border border-white/15"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newFeatureLabel.trim()) return;
                      setFeatures((prev) => [...prev, { label: newFeatureLabel.trim(), enabled: true }]);
                      setNewFeatureLabel('');
                    }}
                    className="px-3 py-1.5 rounded border border-white/15 hover:border-[#77DDF7]"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingPlan(null);
                    setCreatingNew(false);
                  }}
                  className="px-4 py-2 rounded-lg border border-white/15 text-[#8E9BB2]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
