import React, { useState } from 'react';
import { Check, Copy, Loader2, Play, Sparkles } from 'lucide-react';
import {
  VOICE_STUDIO_LANGUAGES,
  type VoiceStudioPodcastTools,
} from '../../types/voiceStudio.ts';
import { formatClock } from '../../services/voiceStudioClient.ts';

interface PodcastToolsTabProps {
  hasTranscript: boolean;
  tools: VoiceStudioPodcastTools;
  generating: boolean;
  onGenerate: (outputLanguage: string) => Promise<void>;
  onSeek: (timeSec: number) => void;
}

function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1600);
      }}
      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-zinc-800 text-[11px] text-zinc-400 hover:text-zinc-100 whitespace-nowrap shrink-0"
    >
      {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
      {copied ? 'Copied' : label}
    </button>
  );
}

export const PodcastToolsTab: React.FC<PodcastToolsTabProps> = ({
  hasTranscript,
  tools,
  generating,
  onGenerate,
  onSeek,
}) => {
  const [outputLang, setOutputLang] = useState('auto');
  const hasContent = Boolean(
    tools.summary ||
      tools.detailedNotes ||
      (tools.keyPoints && tools.keyPoints.length > 0) ||
      (tools.chapters && tools.chapters.length > 0)
  );

  if (!hasTranscript) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-[#121715] p-8 text-center">
        <p className="text-sm font-medium text-zinc-200">Transcript needed for AI Podcast Intelligence</p>
        <p className="text-xs text-zinc-400 mt-1">
          Summaries, detailed notes, quotes, chapters, speaker takeaways, Q&amp;A, action items, SEO keywords, and social posts are generated strictly from your actual transcript.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-[#121715] p-3.5">
        <div>
          <p className="text-xs font-semibold text-zinc-100">AI Podcast Intelligence V2</p>
          <p className="text-[11px] text-zinc-400">
            Grounded strictly in your transcribed dialogue — zero invented facts or guests.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={outputLang}
            onChange={(e) => setOutputLang(e.target.value)}
            className="rounded-lg border border-zinc-800 bg-[#0D1210] px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500/60"
            aria-label="Podcast AI output language"
          >
            {VOICE_STUDIO_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code} className="bg-zinc-900">
                {l.code === 'auto' ? 'Same as transcript' : l.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void onGenerate(outputLang)}
            disabled={generating}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 text-xs font-semibold hover:bg-emerald-400 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {generating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                {hasContent ? 'Regenerate Report' : 'Generate Report'}
              </>
            )}
          </button>
        </div>
      </div>

      {hasContent && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {tools.summary && (
            <section className="rounded-xl border border-zinc-800 bg-[#121715] p-4 space-y-2 lg:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Summary</h3>
                <CopyButton text={tools.summary} />
              </div>
              <p
                className="text-sm leading-relaxed text-zinc-100"
                style={{ fontFamily: "'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif" }}
              >
                {tools.summary}
              </p>
            </section>
          )}

          {tools.detailedNotes && (
            <section className="rounded-xl border border-zinc-800 bg-[#121715] p-4 space-y-2 lg:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  Detailed Show Notes
                </h3>
                <CopyButton text={tools.detailedNotes} />
              </div>
              <p
                className="text-xs leading-relaxed text-zinc-200 whitespace-pre-line"
                style={{ fontFamily: "'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif" }}
              >
                {tools.detailedNotes}
              </p>
            </section>
          )}

          {tools.keyPoints && tools.keyPoints.length > 0 && (
            <section className="rounded-xl border border-zinc-800 bg-[#121715] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  Key Takeaways
                </h3>
                <CopyButton text={tools.keyPoints.map((p) => `• ${p}`).join('\n')} />
              </div>
              <ul className="space-y-2 text-xs leading-relaxed text-zinc-200">
                {tools.keyPoints.map((pt, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-emerald-400 font-mono mt-0.5">{String(i + 1).padStart(2, '0')}</span>
                    <span style={{ fontFamily: "'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif" }}>
                      {pt}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {tools.chapters && tools.chapters.length > 0 && (
            <section className="rounded-xl border border-zinc-800 bg-[#121715] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Chapters</h3>
                <CopyButton
                  text={tools.chapters.map((c) => `${formatClock(c.startSec)} ${c.title}`).join('\n')}
                />
              </div>
              <div className="space-y-2">
                {tools.chapters.map((ch, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 text-xs">
                    <button
                      type="button"
                      onClick={() => onSeek(ch.startSec)}
                      className="inline-flex items-center gap-1 font-mono tabular-nums text-emerald-400 hover:text-emerald-300 shrink-0 mt-0.5"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      {formatClock(ch.startSec)}
                    </button>
                    <div>
                      <p className="font-medium text-zinc-100">{ch.title}</p>
                      {ch.summary && <p className="text-zinc-400 text-[11px] mt-0.5">{ch.summary}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {tools.importantQuotes && tools.importantQuotes.length > 0 && (
            <section className="rounded-xl border border-zinc-800 bg-[#121715] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  Important Quotes
                </h3>
                <CopyButton text={tools.importantQuotes.map((q) => `"${q}"`).join('\n')} />
              </div>
              <div className="space-y-2">
                {tools.importantQuotes.map((q, i) => (
                  <blockquote
                    key={i}
                    className="rounded-lg border border-white/[0.06] bg-black/30 px-3.5 py-2.5 text-xs italic leading-relaxed text-zinc-200"
                    style={{ fontFamily: "'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif" }}
                  >
                    &ldquo;{q}&rdquo;
                  </blockquote>
                ))}
              </div>
            </section>
          )}

          {tools.speakerSummaries && tools.speakerSummaries.length > 0 && (
            <section className="rounded-xl border border-zinc-800 bg-[#121715] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  Speaker-Wise Summaries
                </h3>
                <CopyButton
                  text={tools.speakerSummaries.map((s) => `${s.speaker}: ${s.summary}`).join('\n')}
                />
              </div>
              <div className="space-y-2 text-xs">
                {tools.speakerSummaries.map((sp, i) => (
                  <div key={i} className="rounded-lg border border-zinc-800 bg-[#0D1210] p-2.5">
                    <p className="font-semibold text-emerald-300">{sp.speaker}</p>
                    <p className="text-zinc-300 mt-0.5 leading-relaxed">{sp.summary}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {tools.qna && tools.qna.length > 0 && (
            <section className="rounded-xl border border-zinc-800 bg-[#121715] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  Q&amp;A Breakdown
                </h3>
                <CopyButton
                  text={tools.qna.map((qa) => `Q: ${qa.question}\nA: ${qa.answer}`).join('\n\n')}
                />
              </div>
              <div className="space-y-2.5 text-xs">
                {tools.qna.map((qa, i) => (
                  <div key={i} className="space-y-1">
                    <p className="font-semibold text-zinc-100">Q: {qa.question}</p>
                    <p className="text-zinc-400 leading-relaxed">A: {qa.answer}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {((tools.actionItems && tools.actionItems.length > 0) ||
            (tools.educationalNotes && tools.educationalNotes.length > 0)) && (
            <section className="rounded-xl border border-zinc-800 bg-[#121715] p-4 space-y-3">
              {tools.actionItems && tools.actionItems.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                      Action Items
                    </h3>
                    <CopyButton text={tools.actionItems.map((a) => `- ${a}`).join('\n')} />
                  </div>
                  <ul className="space-y-1 text-xs text-zinc-200 list-disc pl-4">
                    {tools.actionItems.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>
              )}
              {tools.educationalNotes && tools.educationalNotes.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                      Educational Notes
                    </h3>
                    <CopyButton text={tools.educationalNotes.map((n) => `- ${n}`).join('\n')} />
                  </div>
                  <ul className="space-y-1 text-xs text-zinc-300 list-disc pl-4">
                    {tools.educationalNotes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {tools.titles && tools.titles.length > 0 && (
            <section className="rounded-xl border border-zinc-800 bg-[#121715] p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  Suggested Titles
                </h3>
                <CopyButton text={tools.titles.join('\n')} />
              </div>
              <ul className="space-y-1.5 text-xs text-zinc-200">
                {tools.titles.map((t, i) => (
                  <li key={i} className="flex items-center justify-between gap-2">
                    <span style={{ fontFamily: "'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif" }}>
                      {t}
                    </span>
                    <CopyButton text={t} label="" />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {tools.youtubeDescription && (
            <section className="rounded-xl border border-zinc-800 bg-[#121715] p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  YouTube Description
                </h3>
                <CopyButton text={tools.youtubeDescription} />
              </div>
              <p
                className="text-xs leading-relaxed text-zinc-300 whitespace-pre-line"
                style={{ fontFamily: "'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif" }}
              >
                {tools.youtubeDescription}
              </p>
            </section>
          )}

          {(tools.socialCaption || (tools.socialPosts && tools.socialPosts.length > 0)) && (
            <section className="rounded-xl border border-zinc-800 bg-[#121715] p-4 space-y-3">
              {tools.socialCaption && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                      Social Media Caption
                    </h3>
                    <CopyButton text={tools.socialCaption} />
                  </div>
                  <p className="text-xs leading-relaxed text-zinc-300 whitespace-pre-line">
                    {tools.socialCaption}
                  </p>
                </div>
              )}
              {tools.socialPosts && tools.socialPosts.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Platform-Ready Posts
                  </h4>
                  {tools.socialPosts.map((post, i) => (
                    <div key={i} className="rounded-lg border border-zinc-800 bg-[#0D1210] p-2.5 flex items-start justify-between gap-2">
                      <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-line">{post}</p>
                      <CopyButton text={post} label="" />
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {((tools.topics && tools.topics.length > 0) ||
            (tools.keywords && tools.keywords.length > 0) ||
            (tools.hashtags && tools.hashtags.length > 0)) && (
            <section className="rounded-xl border border-zinc-800 bg-[#121715] p-4 space-y-3">
              {tools.topics && tools.topics.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Topics</h3>
                    <CopyButton text={tools.topics.join(', ')} />
                  </div>
                  <p className="text-xs text-zinc-200">{tools.topics.join(' · ')}</p>
                </div>
              )}
              {tools.keywords && tools.keywords.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                      SEO Keywords
                    </h3>
                    <CopyButton text={tools.keywords.join(', ')} />
                  </div>
                  <p className="text-xs text-zinc-300">{tools.keywords.join(' · ')}</p>
                </div>
              )}
              {tools.hashtags && tools.hashtags.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Hashtags</h3>
                    <CopyButton text={tools.hashtags.join(' ')} />
                  </div>
                  <p className="text-xs text-emerald-300 font-medium">{tools.hashtags.join(' ')}</p>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
};
