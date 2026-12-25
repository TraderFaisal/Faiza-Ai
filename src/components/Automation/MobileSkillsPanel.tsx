import React, { useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  ExternalLink,
  GitBranch,
  Play,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  mobileSkillsRegistry,
  validateExternalSkillManifest,
  type ExternalSkillManifest,
  type MobileSkillExecutionResult,
} from '../../services/automation/MobileSkillsRegistry.ts';

export const MobileSkillsPanel: React.FC = () => {
  const skills = mobileSkillsRegistry.listSkills();
  const repos = mobileSkillsRegistry.getEvaluatedRepositories();
  const [manifests, setManifests] = useState<ExternalSkillManifest[]>(() =>
    mobileSkillsRegistry.listExternalManifests()
  );
  const [runningSkillId, setRunningSkillId] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<MobileSkillExecutionResult | null>(null);

  const [mId, setMId] = useState('');
  const [mName, setMName] = useState('');
  const [mVersion, setMVersion] = useState('1.0.0');
  const [mSource, setMSource] = useState('');
  const [mLicense, setMLicense] = useState('MIT');
  const [mActions, setMActions] = useState('tap_element, scroll');
  const [mFeedback, setMFeedback] = useState<{ ok: boolean; messages: string[] } | null>(null);

  const handleQuickTest = async (skillId: string, action: string) => {
    setRunningSkillId(skillId);
    try {
      const res = await mobileSkillsRegistry.executeSkill(skillId, action);
      setLastResult(res);
    } finally {
      setRunningSkillId(null);
    }
  };

  const handleRegisterManifest = (e: React.FormEvent) => {
    e.preventDefault();
    const manifest: ExternalSkillManifest = {
      id: mId.trim().toLowerCase(),
      name: mName.trim(),
      description: 'Validated external skill metadata (sandboxed; no arbitrary remote code executed).',
      version: mVersion.trim(),
      source: mSource.trim(),
      license: mLicense,
      supportedActions: mActions
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean),
      requiredPermissions: ['accessibility'],
    };
    const check = validateExternalSkillManifest(manifest);
    if (!check.valid) {
      setMFeedback({ ok: false, messages: check.errors });
      return;
    }
    const saved = mobileSkillsRegistry.registerValidatedManifest(manifest);
    if (saved.ok) {
      setManifests(mobileSkillsRegistry.listExternalManifests());
      setMFeedback({ ok: true, messages: [`Registered validated metadata for "${manifest.name}".`] });
      setMId('');
      setMName('');
      setMSource('');
    } else {
      setMFeedback({ ok: false, messages: saved.errors });
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Skill Execution Feedback */}
      {lastResult && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-start justify-between gap-3 ${
            lastResult.success
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
          }`}
        >
          <div className="space-y-1 min-w-0">
            <div className="font-semibold flex items-center gap-1.5">
              {lastResult.success ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
              )}
              <span>
                {lastResult.skillId} · {lastResult.action}{' '}
                {lastResult.method ? `(${lastResult.method})` : ''}
              </span>
            </div>
            {lastResult.error && <p className="text-[11px] opacity-90">{lastResult.error}</p>}
            {lastResult.data && (
              <pre className="text-[10px] font-mono opacity-85 overflow-x-auto max-h-28 whitespace-pre-wrap">
                {JSON.stringify(lastResult.data, null, 2)}
              </pre>
            )}
          </div>
          <button
            type="button"
            onClick={() => setLastResult(null)}
            className="text-[10px] font-mono text-slate-400 hover:text-white shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Executable Built-in Mobile Skills */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold flex items-center gap-2 text-[#77DDF7]">
              <Cpu className="w-4 h-4" />
              <span>Registered Executable Mobile Skills ({skills.length})</span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">
              Every built-in skill invokes real native Android Accessibility, Intent, or Reliability functions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleQuickTest('screen_analysis', 'compatibility_check')}
            disabled={runningSkillId === 'screen_analysis'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold border border-[#77DDF7]/45 bg-[#77DDF7]/15 text-[#0284C7] dark:text-[#77DDF7] disabled:opacity-50"
          >
            <Play className="w-3 h-3" />
            <span>Check Active App Compatibility</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {skills.map((skill) => {
            const safeTestAction =
              skill.id === 'screen_analysis'
                ? 'compatibility_check'
                : skill.id === 'app_launching'
                  ? 'list_installed'
                  : skill.id === 'text_entry'
                    ? 'inspect_field'
                    : skill.id === 'error_recovery'
                      ? 'emergency_stop'
                      : null;

            return (
              <div
                key={skill.id}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-[#EAF0FA]">
                      {skill.name}
                    </p>
                    <p className="text-[10px] font-mono text-slate-500 dark:text-[#8E9BB2]">
                      v{skill.version} · {skill.license} · {skill.source}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold uppercase ${
                      skill.status === 'active'
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                    }`}
                  >
                    {skill.status === 'active' ? 'ACTIVE' : 'APK ONLY'}
                  </span>
                </div>

                <p className="text-[11px] text-slate-600 dark:text-[#9AA8C7]">{skill.description}</p>

                <div className="flex flex-wrap gap-1">
                  {skill.supportedActions.map((act) => (
                    <span
                      key={act}
                      className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-white dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#9AA8C7]"
                    >
                      {act}
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 text-[10px] text-slate-500 dark:text-[#8E9BB2]">
                  <span>
                    Permissions:{' '}
                    {skill.requiredPermissions.length > 0
                      ? skill.requiredPermissions.join(', ')
                      : 'None'}
                  </span>
                  {safeTestAction && (
                    <button
                      type="button"
                      disabled={runningSkillId === skill.id}
                      onClick={() => void handleQuickTest(skill.id, safeTestAction)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#77DDF7]/35 text-[#77DDF7] hover:bg-[#77DDF7]/10 disabled:opacity-50"
                    >
                      <Play className="w-2.5 h-2.5" />
                      <span>Test</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Evaluated Open-Source Android Automation Repositories */}
      <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-white/10">
        <div>
          <h3 className="text-sm font-semibold flex items-center gap-2 text-[#B78CFF]">
            <GitBranch className="w-4 h-4" />
            <span>Open-Source Repository Evaluation</span>
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">
            Evaluated for license, SDK compatibility, security, and architectural conflicts. Only compatible patterns are reused; no incompatible runtimes or unverified repos are imported.
          </p>
        </div>

        <div className="space-y-2">
          {repos.map((repo) => (
            <div
              key={repo.id}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <a
                  href={repo.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold text-[#77DDF7] hover:underline inline-flex items-center gap-1"
                >
                  <span>{repo.name}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <div className="flex items-center gap-1.5 text-[10px] font-mono">
                  <span className="px-2 py-0.5 rounded bg-white dark:bg-[#0C1220] border border-slate-200 dark:border-white/10">
                    {repo.license}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded font-semibold uppercase ${
                      repo.integrationStatus === 'patterns_integrated'
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : repo.integrationStatus === 'incompatible_dependency'
                          ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                          : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                    }`}
                  >
                    {repo.integrationStatus.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-[#9AA8C7]">{repo.architecture}</p>
              <p className="text-[10px] text-slate-500 dark:text-[#8E9BB2]">
                SDK: {repo.androidSdkCompatibility} · Conflict check: {repo.conflictCheck}
              </p>
              {repo.reusedConcepts.length > 0 && (
                <p className="text-[10px] text-emerald-500 dark:text-emerald-300">
                  Reused: {repo.reusedConcepts.join(' · ')}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Sandboxed External Skill Manifest Validator */}
      <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-white/10">
        <div>
          <h3 className="text-sm font-semibold flex items-center gap-2 text-slate-900 dark:text-[#EAF0FA]">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Sandboxed External Skill Discovery &amp; Validator</span>
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">
            Validates schema, semver, trusted HTTPS GitHub source, and permissive license before registering metadata. Arbitrary downloaded code is never executed.
          </p>
        </div>

        <form onSubmit={handleRegisterManifest} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          <input
            type="text"
            value={mId}
            onChange={(e) => setMId(e.target.value)}
            placeholder="Skill id (e.g. youtube_helper)"
            className="px-3 py-2 rounded-lg text-xs bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/10"
          />
          <input
            type="text"
            value={mName}
            onChange={(e) => setMName(e.target.value)}
            placeholder="Display name"
            className="px-3 py-2 rounded-lg text-xs bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/10"
          />
          <input
            type="text"
            value={mVersion}
            onChange={(e) => setMVersion(e.target.value)}
            placeholder="1.0.0"
            className="px-3 py-2 rounded-lg text-xs bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/10"
          />
          <input
            type="text"
            value={mSource}
            onChange={(e) => setMSource(e.target.value)}
            placeholder="https://github.com/owner/repo"
            className="px-3 py-2 rounded-lg text-xs bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/10 sm:col-span-2"
          />
          <select
            value={mLicense}
            onChange={(e) => setMLicense(e.target.value)}
            className="px-3 py-2 rounded-lg text-xs bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/10"
          >
            <option value="MIT">MIT</option>
            <option value="Apache-2.0">Apache-2.0</option>
            <option value="BSD-3-Clause">BSD-3-Clause</option>
            <option value="BSD-2-Clause">BSD-2-Clause</option>
            <option value="ISC">ISC</option>
          </select>
          <input
            type="text"
            value={mActions}
            onChange={(e) => setMActions(e.target.value)}
            placeholder="Actions (comma-separated)"
            className="px-3 py-2 rounded-lg text-xs bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/10 sm:col-span-2"
          />
          <button
            type="submit"
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#77DDF7]/20 text-[#0284C7] dark:text-[#77DDF7] border border-[#77DDF7]/45 hover:bg-[#77DDF7]/30"
          >
            Validate &amp; Register Metadata
          </button>
        </form>

        {mFeedback && (
          <div
            className={`p-2.5 rounded-lg border text-xs ${
              mFeedback.ok
                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
            }`}
          >
            {mFeedback.messages.map((msg) => (
              <p key={msg}>{msg}</p>
            ))}
          </div>
        )}

        {manifests.length > 0 && (
          <div className="space-y-1.5">
            {manifests.map((m) => (
              <div
                key={m.id}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-semibold">{m.name}</span>{' '}
                  <span className="font-mono text-[10px] text-slate-500">
                    v{m.version} · {m.license}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    mobileSkillsRegistry.removeExternalManifest(m.id);
                    setManifests(mobileSkillsRegistry.listExternalManifests());
                  }}
                  className="text-rose-400 hover:text-rose-300 inline-flex items-center gap-1 text-[11px]"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
