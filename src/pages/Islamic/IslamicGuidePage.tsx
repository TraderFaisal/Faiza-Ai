import React, { useState } from 'react';
import {
  BookOpen,
  Compass,
  HeartHandshake,
  Landmark,
  MessageCircle,
  MessageSquarePlus,
  Moon,
  PhoneCall,
  Scale,
  ScrollText,
  Sparkles,
  Sun,
  Users,
} from 'lucide-react';
import { HologramStage } from '../../components/Avatar/HologramStage.tsx';
import { ChatComposer } from '../../components/Chat/ChatComposer.tsx';
import { ChatStream } from '../../components/Chat/ChatStream.tsx';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import type { ChatMessage, MadhhabPreference } from '../../types/faiza.ts';

const MADHHAB_OPTIONS: Array<{ id: MadhhabPreference; label: string }> = [
  { id: 'General', label: 'General (All 4)' },
  { id: 'Hanafi', label: 'Hanafi' },
  { id: 'Maliki', label: 'Maliki' },
  { id: "Shafi'i", label: "Shafi'i" },
  { id: 'Hanbali', label: 'Hanbali' },
];

const ISLAMIC_TOPICS: Array<{
  id: string;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  prompt: string;
}> = [
  {
    id: 'Quran & Tafsir',
    label: 'Quran & Tafsir',
    subtitle: 'Original Arabic, meaning & Tafsir',
    icon: BookOpen,
    prompt: 'সূরা ফাতিহার মূল আরবি, বাংলা উচ্চারণ, অর্থ ও সংক্ষিপ্ত তাফসির বুঝিয়ে বলো।',
  },
  {
    id: 'Sahih Hadith',
    label: 'Sahih Hadith',
    subtitle: 'Verified collections & explanation',
    icon: ScrollText,
    prompt: 'নিয়তের গুরুত্ব সম্পর্কে সহিহ বুখারির প্রথম হাদিসটির মূল শিক্ষা সহজ বাংলায় বলো।',
  },
  {
    id: 'Salah & Wudu',
    label: 'Salah & Wudu',
    subtitle: 'Step-by-step prayer & purification',
    icon: Sun,
    prompt: 'সহজভাবে সঠিক নিয়মে ওযু এবং নামাজ আদায়ের মৌলিক ধাপগুলো বুঝিয়ে দাও।',
  },
  {
    id: 'Daily Duas & Adhkar',
    label: 'Daily Duas & Adhkar',
    subtitle: 'Morning, evening & daily supplications',
    icon: Sparkles,
    prompt: 'সকাল-সন্ধ্যার নির্ভরযোগ্য কিছু মাসনুন দোয়া আরবি, উচ্চারণ ও বাংলা অর্থসহ দাও।',
  },
  {
    id: 'Seerah of Prophet ﷺ',
    label: 'Seerah of Prophet ﷺ',
    subtitle: 'Life, mercy & character lessons',
    icon: HeartHandshake,
    prompt: 'রাসূলুল্লাহ ﷺ-এর চরিত্র, ধৈর্য ও মানুষের সাথে সদ্ব্যবহার সম্পর্কে একটি সুন্দর শিক্ষা বলো।',
  },
  {
    id: 'Sawm & Ramadan',
    label: 'Sawm & Ramadan',
    subtitle: 'Fasting rules, virtues & preparation',
    icon: Moon,
    prompt: 'রোজা ভঙ্গের কারণ এবং রোজার আদব ও ফজিলত সম্পর্কে নির্ভরযোগ্য দলিলসহ বুঝিয়ে বলো।',
  },
  {
    id: 'Zakat & Sadaqah',
    label: 'Zakat & Sadaqah',
    subtitle: 'Nisab, eligibility & charity adab',
    icon: Scale,
    prompt: 'যাকাত ফরজ হওয়ার মৌলিক শর্ত, নিসাব এবং যাকাত বণ্টনের খাতগুলো সংক্ষেপে বুঝিয়ে বলো।',
  },
  {
    id: 'Hajj & Umrah',
    label: 'Hajj & Umrah',
    subtitle: 'Pillars, Ihram & spiritual preparation',
    icon: Landmark,
    prompt: 'উমরাহ পালনের মৌলিক ফরজ ও সুন্নাহ ধাপগুলো সহজভাবে সাজিয়ে বলো।',
  },
  {
    id: 'Halal, Haram & Fiqh',
    label: 'Halal & Fiqh',
    subtitle: 'Daily rulings & Madhhab clarity',
    icon: Compass,
    prompt: 'হালাল উপার্জনের গুরুত্ব এবং দৈনন্দিন লেনদেনে সতর্কতা সম্পর্কে কুরআন ও হাদিসের আলোকে বলো।',
  },
  {
    id: 'Family & Islamic Adab',
    label: 'Family & Adab',
    subtitle: 'Parents, marriage & good character',
    icon: Users,
    prompt: 'মা-বাবার সাথে সদ্ব্যবহার ও পরিবারের প্রতি দায়িত্ব সম্পর্কে ইসলামের নির্দেশনা কী?',
  },
];

const QUICK_ISLAMIC_PROMPTS = [
  'ঘুমের আগে পড়ার সহিহ দোয়া আরবি ও উচ্চারণসহ দাও',
  'আয়াতুল কুরসির বাংলা অর্থ ও ফজিলত কী?',
  'মন খারাপ বা দুশ্চিন্তা হলে ইসলামে কী করণীয়?',
  'নতুনদের জন্য নামাজ শেখার সহজ গাইড দাও',
  'Explain the etiquette of making Dua respectfully',
];

export const IslamicGuidePage: React.FC = () => {
  const {
    islamicModeGlobal,
    setIslamicModeGlobal,
    islamicTopic,
    setIslamicTopic,
    madhhabPreference,
    setMadhhabPreference,
    islamicIncludeTransliteration,
    setIslamicIncludeTransliteration,
    setCallModeOpen,
    toggleContinuousVoice,
    continuousVoiceActive,
    sendMessage,
    isStreaming,
    createNewConversation,
    setSessionDrawerOpen,
    setActivePage,
    jarvisState,
    currentEmotion,
    audioLevel,
    avatarGesture,
    restorePreviousAvatarMode,
    preferences,
  } = useFaiza();

  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [draftText, setDraftText] = useState('');
  const [controlsFocused, setControlsFocused] = useState(false);

  const askWithIslamicContext = async (prompt: string, topicOverride?: string) => {
    if (isStreaming) return;
    await sendMessage({
      text: prompt,
      companionContext: {
        mode: 'islamic',
        islamicTopic: topicOverride ?? islamicTopic ?? undefined,
        madhhabPreference,
        includeTransliteration: islamicIncludeTransliteration,
      },
    });
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-w-0 min-h-0 faiza-mobile-scroll lg:overflow-hidden bg-[#070810] text-[#F4F6FF]">
      {/* Left / Top Islamic Guide Controls Rail */}
      <div
        onFocusCapture={() => setControlsFocused(true)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setControlsFocused(false);
          }
        }}
        className={`w-full lg:w-[390px] xl:w-[420px] shrink-0 lg:overflow-y-auto lg:overscroll-contain border-b lg:border-b-0 lg:border-r border-white/10 bg-[#0A0D16]/90 p-4 sm:p-5 space-y-5 lg:max-h-none ${
          controlsFocused ? '' : "max-lg:[[data-keyboard-open='true']_&]:hidden"
        }`}
      >
        {/* Identity & Live Islamic Hologram Stage */}
        <section className="rounded-xl border border-emerald-400/25 bg-[#08131B]/90 p-4 space-y-3.5">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <h1 className="font-display text-base font-semibold text-[#F4F6FF]">
                FAIZA Islamic Guide
              </h1>
              <button
                type="button"
                onClick={() => setIslamicModeGlobal(!islamicModeGlobal)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  islamicModeGlobal
                    ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                    : 'border-white/15 bg-[#070810] text-[#A2A8BC] hover:text-[#F4F6FF]'
                }`}
              >
                {islamicModeGlobal ? 'Active Everywhere' : 'Enable Everywhere'}
              </button>
            </div>
            <p className="text-xs text-[#A2A8BC]">
              Quran, Sahih Hadith &amp; Classical Tafsir · AI Learning Assistant
            </p>
          </div>

          <HologramStage
            mode="islamic"
            state={jarvisState}
            emotion={currentEmotion}
            audioLevel={audioLevel}
            gesture={avatarGesture}
            accentColor={preferences.accentColor}
            animationIntensity={preferences.animationIntensity}
            sizePx={172}
            heightCss="clamp(180px, 26dvh, 240px)"
            showStateBadge
            onReturnPreviousMode={() => {
              restorePreviousAvatarMode();
              setActivePage('hud');
            }}
            onClick={() => setCallModeOpen(true)}
          />

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setCallModeOpen(true)}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-emerald-500 text-[#04120C] text-xs font-semibold hover:bg-emerald-400 transition-colors whitespace-nowrap"
            >
              <PhoneCall className="w-4 h-4 shrink-0" />
              <span>Voice Mode (বাংলা)</span>
            </button>
            <button
              type="button"
              onClick={() => void toggleContinuousVoice()}
              className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                continuousVoiceActive
                  ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                  : 'border-white/15 bg-[#070810] text-[#F4F6FF] hover:border-emerald-400/50'
              }`}
            >
              <MessageCircle className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{continuousVoiceActive ? 'Stop Mic' : 'Hands-Free Mic'}</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
            <span className="text-xs text-[#A2A8BC]">Arabic Bengali Pronunciation</span>
            <button
              type="button"
              onClick={() => setIslamicIncludeTransliteration(!islamicIncludeTransliteration)}
              className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                islamicIncludeTransliteration
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                  : 'border-white/10 bg-[#070810] text-[#A2A8BC]'
              }`}
            >
              {islamicIncludeTransliteration ? 'উচ্চারণ ON' : 'উচ্চারণ OFF'}
            </button>
          </div>
        </section>

        {/* Madhhab Perspective Selector */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-medium text-[#A2A8BC]">Fiqh &amp; Madhhab Focus</h2>
            <span className="text-[11px] text-[#6F768C]">Balanced 4 Sunni Madhhabs</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-1.5">
            {MADHHAB_OPTIONS.map((m) => {
              const selected = madhhabPreference === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMadhhabPreference(m.id)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-medium text-left whitespace-nowrap truncate transition-colors ${
                    selected
                      ? 'border-emerald-400/65 bg-emerald-500/12 text-[#F4F6FF]'
                      : 'border-white/10 bg-[#070810]/70 text-[#A2A8BC] hover:text-[#F4F6FF] hover:border-white/25'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* 10 Authentic Study Categories */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-medium text-[#A2A8BC]">Islamic Learning Topics</h2>
            {islamicTopic && (
              <button
                type="button"
                onClick={() => setIslamicTopic(null)}
                className="text-xs text-emerald-300 hover:underline whitespace-nowrap"
              >
                Clear focus
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
            {ISLAMIC_TOPICS.map((topic) => {
              const Icon = topic.icon;
              const active = islamicTopic === topic.id;
              return (
                <button
                  key={topic.id}
                  type="button"
                  disabled={isStreaming}
                  onClick={() => {
                    setIslamicTopic(topic.id);
                    void askWithIslamicContext(topic.prompt, topic.id);
                  }}
                  className={`min-h-[46px] p-2.5 rounded-xl border text-left transition-colors flex items-center gap-3 ${
                    active
                      ? 'border-emerald-400/65 bg-[#101421] text-[#F4F6FF]'
                      : 'border-white/10 bg-[#070810]/70 text-[#A2A8BC] hover:text-[#F4F6FF] hover:border-white/20'
                  }`}
                >
                  <span className="w-8 h-8 rounded-lg bg-[#101421] border border-white/10 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-emerald-400" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{topic.label}</p>
                    <p className="text-[11px] text-[#6F768C] truncate">{topic.subtitle}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Scholarly Honesty & Adab Disclaimer */}
        <p className="text-[11px] leading-relaxed text-[#8E9BB2] border-t border-white/10 pt-3">
          FAIZA Islamic Guide is an AI learning assistant, not a human Alim or Mufti. For personal fatwas, divorce, inheritance, or sensitive religious rulings, always consult a qualified local scholar.
        </p>
      </div>

      {/* Right Main Islamic Guidance Thread */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 max-lg:min-h-[68dvh] bg-[#070810]">
        <div className="shrink-0 px-4 sm:px-6 py-3 border-b border-white/10 bg-[#0A0D16]/85 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-semibold text-[#F4F6FF] truncate">
              Islamic Knowledge &amp; Guidance
            </h2>
            <p className="text-xs text-[#A2A8BC] truncate">
              <span>{islamicTopic || 'All Authentic Topics'}</span>
              <span aria-hidden="true"> · </span>
              <span>{madhhabPreference} Perspective</span>
              <span aria-hidden="true"> · </span>
              <span>{islamicIncludeTransliteration ? 'With Pronunciation' : 'Standard Text'}</span>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSessionDrawerOpen(true)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-white/15 bg-[#101421] text-xs text-[#A2A8BC] hover:text-[#F4F6FF] whitespace-nowrap"
            >
              Threads
            </button>
            <button
              type="button"
              onClick={() => {
                void createNewConversation().then(() => setActivePage('islamic'));
              }}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-400/45 bg-[#101421] text-xs font-medium text-emerald-300 hover:border-emerald-400 whitespace-nowrap"
            >
              <MessageSquarePlus className="w-3.5 h-3.5 shrink-0" />
              <span>New Session</span>
            </button>
          </div>
        </div>

        {/* Quick Questions Bar */}
        <div className="shrink-0 px-4 sm:px-6 py-2.5 border-b border-white/[0.06] bg-[#0A0D16]/45 flex items-center gap-2 overflow-x-auto touch-pan-x no-scrollbar">
          <span className="text-xs font-medium text-emerald-300 shrink-0 whitespace-nowrap">
            Ask:
          </span>
          {QUICK_ISLAMIC_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isStreaming}
              onClick={() => void askWithIslamicContext(prompt)}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-white/10 bg-[#101421] text-xs text-[#A2A8BC] hover:text-[#F4F6FF] hover:border-emerald-400/50 whitespace-nowrap shrink-0 transition-colors"
            >
              {prompt}
            </button>
          ))}
        </div>

        <ChatStream
          mobileUnbounded
          onStartEdit={(msg) => {
            setEditingMessage(msg);
            setDraftText(msg.content);
          }}
        />

        <div className="shrink-0 max-lg:sticky max-lg:bottom-0 max-lg:z-20">
          <ChatComposer
            editingMessage={editingMessage}
            onCancelEdit={() => {
              setEditingMessage(null);
              setDraftText('');
            }}
            draftText={draftText}
            setDraftText={setDraftText}
          />
        </div>
      </div>
    </div>
  );
};
