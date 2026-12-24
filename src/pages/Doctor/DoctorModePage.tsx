import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  BookmarkCheck,
  BookOpen,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  FileText,
  FlaskConical,
  Image as ImageIcon,
  MessageSquare,
  Mic,
  Moon,
  Pill,
  ScanText,
  Settings2,
  Stethoscope,
  Sun,
  UserCheck,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { doctorClient } from '../../services/doctor/doctorClient.ts';
import { faizaVoicePlayer } from '../../services/voice/speechSynthesis.ts';
import {
  DOCTOR_DEFAULT_SETTINGS,
  EMPTY_DOCTOR_HEALTH_PROFILE,
  type DoctorCharacterState,
  type DoctorConsultationSession,
  type DoctorEmergencyAssessment,
  type DoctorHealthProfile,
  type DoctorMessage,
  type DoctorReminderItem,
  type DoctorReportSummaryRecord,
  type DoctorSettings,
  type DoctorThemeId,
  type DoctorTopicId,
} from '../../types/doctor.ts';
import { DoctorCharacter } from '../../components/Doctor/DoctorCharacter.tsx';
import {
  DoctorConsultationPanel,
  type DoctorDocumentContext,
} from '../../components/Doctor/DoctorConsultationPanel.tsx';
import { DoctorSettingsPanel } from '../../components/Doctor/DoctorSettingsPanel.tsx';
import { DoctorVoicePanel } from '../../components/Doctor/DoctorVoicePanel.tsx';
import { HealthEducationPanel } from '../../components/Doctor/HealthEducationPanel.tsx';
import { HealthProfilePanel } from '../../components/Doctor/HealthProfilePanel.tsx';
import { MedicalEmergencyBanner } from '../../components/Doctor/MedicalEmergencyBanner.tsx';
import { MedicalHistoryPanel } from '../../components/Doctor/MedicalHistoryPanel.tsx';
import { MedicalImagePanel } from '../../components/Doctor/MedicalImagePanel.tsx';
import {
  MedicalInsightsPanel,
  type DoctorTabId,
} from '../../components/Doctor/MedicalInsightsPanel.tsx';
import { MedicalReportAnalyzer } from '../../components/Doctor/MedicalReportAnalyzer.tsx';
import { MedicalResearchPanel } from '../../components/Doctor/MedicalResearchPanel.tsx';
import { MedicineInfoPanel } from '../../components/Doctor/MedicineInfoPanel.tsx';
import { PrescriptionReaderPanel } from '../../components/Doctor/PrescriptionReaderPanel.tsx';
import { SavedReportsPanel } from '../../components/Doctor/SavedReportsPanel.tsx';
import { SymptomChecker } from '../../components/Doctor/SymptomChecker.tsx';

const NAV_ITEMS: Array<{
  id: DoctorTabId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'consult', label: 'Medical Chat', shortLabel: 'Chat', icon: MessageSquare },
  { id: 'prescriptions', label: 'Prescription Reader', shortLabel: 'Rx', icon: ScanText },
  { id: 'research', label: 'Medical Research', shortLabel: 'Research', icon: FlaskConical },
  { id: 'symptoms', label: 'Symptom Guidance', shortLabel: 'Symptoms', icon: Stethoscope },
  { id: 'reports', label: 'Lab Report Analyzer', shortLabel: 'Reports', icon: FileText },
  { id: 'medicines', label: 'Medicine Search', shortLabel: 'Meds', icon: Pill },
  { id: 'education', label: 'Health Education', shortLabel: 'Learn', icon: BookOpen },
  { id: 'saved', label: 'Saved Reports', shortLabel: 'Saved', icon: BookmarkCheck },
  { id: 'history', label: 'Consultation History', shortLabel: 'History', icon: ClipboardList },
  { id: 'voice', label: 'Voice Consultation', shortLabel: 'Voice', icon: Mic },
  { id: 'image', label: 'Image Observation', shortLabel: 'Image', icon: ImageIcon },
  { id: 'profile', label: 'Health Profile', shortLabel: 'Profile', icon: UserCheck },
  { id: 'settings', label: 'Medical Settings', shortLabel: 'Settings', icon: Settings2 },
];

const MOBILE_PRIMARY_TABS: DoctorTabId[] = [
  'consult',
  'prescriptions',
  'research',
  'reports',
  'symptoms',
  'saved',
];

const THEME_BG: Record<DoctorThemeId, string> = {
  clinical_cyan:
    'bg-slate-50 dark:bg-[#060D1A] bg-[radial-gradient(ellipse_at_top,rgba(6,182,212,0.10),transparent_60%)]',
  deep_navy:
    'bg-slate-50 dark:bg-[#040914] bg-[radial-gradient(ellipse_at_top,rgba(14,165,233,0.09),transparent_62%)]',
  teal_hud:
    'bg-slate-50 dark:bg-[#051117] bg-[radial-gradient(ellipse_at_top,rgba(20,184,166,0.11),transparent_60%)]',
};

function makeSessionId(): string {
  return `doc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export const DoctorModePage: React.FC = () => {
  const { setActivePage, setAvatarMode, preferences, updatePreferences } = useFaiza();
  const isDark = preferences.theme !== 'light';

  const [activeTab, setActiveTab] = useState<DoctorTabId>('consult');
  const [settings, setSettings] = useState<DoctorSettings>({ ...DOCTOR_DEFAULT_SETTINGS });
  const [profile, setProfile] = useState<DoctorHealthProfile>({ ...EMPTY_DOCTOR_HEALTH_PROFILE });
  const [history, setHistory] = useState<DoctorConsultationSession[]>([]);
  const [savedReports, setSavedReports] = useState<DoctorReportSummaryRecord[]>([]);
  const [reminders, setReminders] = useState<DoctorReminderItem[]>([]);
  const [sessionId, setSessionId] = useState<string>(() => makeSessionId());
  const [messages, setMessages] = useState<DoctorMessage[]>([]);
  const [activeTopic, setActiveTopic] = useState<DoctorTopicId>('general');
  const [emergency, setEmergency] = useState<DoctorEmergencyAssessment | null>(null);
  const [characterState, setCharacterState] = useState<DoctorCharacterState>('IDLE');
  const [audioLevel, setAudioLevel] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [insightsOpenMobile, setInsightsOpenMobile] = useState(false);
  const [moreMenuOpenMobile, setMoreMenuOpenMobile] = useState(false);
  const [avatarCollapsed, setAvatarCollapsed] = useState(false);
  const [voicePrompt, setVoicePrompt] = useState<{ id: number; text: string } | null>(null);
  const [documentContext, setDocumentContext] = useState<DoctorDocumentContext | null>(null);

  // Preserve independent scroll positions per tab across tab switches
  const panelScrollRef = useRef<HTMLDivElement | null>(null);
  const tabScrollPositionsRef = useRef<Record<string, number>>({});
  const chatScrollTopRef = useRef(0);

  const loadBootstrap = useCallback(async () => {
    try {
      const [boot, reports, rems] = await Promise.all([
        doctorClient.bootstrap(),
        doctorClient.listReports().catch(() => [] as DoctorReportSummaryRecord[]),
        doctorClient.listReminders().catch(() => [] as DoctorReminderItem[]),
      ]);
      setSettings(boot.settings);
      setProfile(boot.profile);
      setHistory(boot.history);
      setSavedReports(reports);
      setReminders(rems);
    } catch {
      // Unauthenticated or transient load error — keep defaults safely
    }
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  const switchTab = useCallback(
    (nextTab: DoctorTabId) => {
      // Save current tab scroll offset before switching
      if (activeTab !== 'consult' && panelScrollRef.current) {
        tabScrollPositionsRef.current[activeTab] = panelScrollRef.current.scrollTop;
      }
      setActiveTab(nextTab);
      setMoreMenuOpenMobile(false);
    },
    [activeTab]
  );

  // Restore scroll offset when landing on a non-chat scrollable tab
  useEffect(() => {
    if (activeTab === 'consult') return;
    const el = panelScrollRef.current;
    if (!el) return;
    const saved = tabScrollPositionsRef.current[activeTab] || 0;
    requestAnimationFrame(() => {
      if (panelScrollRef.current) {
        panelScrollRef.current.scrollTop = saved;
      }
    });
  }, [activeTab]);

  const handleSpeakReply = useCallback(
    (text: string) => {
      faizaVoicePlayer.unlockAudio();
      void faizaVoicePlayer.speak({
        text,
        voiceId: settings.voiceName || 'Kore',
        speed: settings.voiceRate || 1,
        modeLabel: 'Doctor FAIZA',
        onStart: () => {
          setIsSpeaking(true);
          setCharacterState('SPEAKING');
        },
        onLevel: (lvl) => setAudioLevel(lvl),
        onEnd: () => {
          setIsSpeaking(false);
          setAudioLevel(0);
          setCharacterState('IDLE');
        },
        onError: () => {
          setIsSpeaking(false);
          setAudioLevel(0);
          setCharacterState('IDLE');
        },
      });
    },
    [settings.voiceName, settings.voiceRate]
  );

  const handleSelectSession = (session: DoctorConsultationSession) => {
    setSessionId(session.id);
    setMessages(session.messages);
    setActiveTopic(session.topic);
    chatScrollTopRef.current = 0;
    switchTab('consult');
  };

  const handleNewSession = () => {
    setSessionId(makeSessionId());
    setMessages([]);
    setActiveTopic('general');
    setEmergency(null);
    setCharacterState('IDLE');
    chatScrollTopRef.current = 0;
  };

  const handleVoiceTranscript = (text: string) => {
    switchTab('consult');
    setVoicePrompt({ id: Date.now(), text });
  };

  const handleAttachToChat = useCallback(
    (label: string, summary: string) => {
      setDocumentContext({ label, summary });
      switchTab('consult');
    },
    [switchTab]
  );

  const lastAssistantText = [...messages]
    .reverse()
    .find((m) => m.role === 'assistant' && m.content.trim())?.content;

  return (
    <div
      className={`flex h-full min-h-0 w-full flex-col overflow-hidden text-slate-900 dark:text-slate-100 ${THEME_BG[settings.theme]}`}
    >
      {/* Stable top clinical header */}
      <header className="shrink-0 z-30 border-b border-slate-200 bg-white/95 dark:border-cyan-400/15 dark:bg-[#060D1A]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 px-3 sm:px-4 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-50 dark:border-cyan-400/35 dark:bg-cyan-500/15">
              <Stethoscope className="h-5 w-5 text-cyan-700 dark:text-cyan-300" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm sm:text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                Doctor FAIZA
              </h1>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                Medical Intelligence · Educational guidance only
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void updatePreferences({ theme: isDark ? 'light' : 'dark' })}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Light mode' : 'Dark mode'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:border-cyan-400 dark:border-cyan-400/20 dark:bg-[#0B162B] dark:text-cyan-200 dark:hover:border-cyan-400/45 transition-colors"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setAvatarMode('ai_orb');
                setActivePage('hud');
              }}
              className="min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 hover:border-cyan-400 dark:border-cyan-400/20 dark:bg-[#0B162B] dark:text-slate-200 dark:hover:border-cyan-400/45 whitespace-nowrap transition-colors"
            >
              Back to HUD
            </button>
          </div>
        </div>
      </header>

      {/* Global emergency warning if active */}
      {emergency?.isEmergency && (
        <div className="shrink-0 mx-auto w-full max-w-[1600px] px-3 sm:px-4 pt-2.5">
          <MedicalEmergencyBanner
            emergency={emergency}
            onDismiss={emergency.severity === 'CRITICAL' ? undefined : () => setEmergency(null)}
          />
        </div>
      )}

      {/* Main independent-scroll 3-column desktop grid / flex column mobile workspace */}
      <div className="mx-auto grid w-full max-w-[1600px] flex-1 min-h-0 overflow-hidden grid-cols-1 lg:grid-cols-[224px_minmax(0,1fr)_272px] gap-3 sm:gap-4 px-3 sm:px-4 pt-3 pb-2 lg:pb-3">
        {/* Left Medical Navigation Rail (Desktop — independent scroll) */}
        <nav
          aria-label="Doctor FAIZA navigation"
          className="hidden lg:flex min-h-0 flex-col overflow-y-auto overscroll-contain pr-1 space-y-1"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`flex min-h-[40px] w-full shrink-0 items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-cyan-500/40 bg-cyan-50 text-cyan-900 dark:border-cyan-400/45 dark:bg-cyan-500/20 dark:text-cyan-50'
                    : 'border-transparent text-slate-700 hover:border-slate-200 hover:bg-white dark:text-slate-300 dark:hover:border-cyan-400/15 dark:hover:bg-[#0B162B]/80 dark:hover:text-slate-100'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-cyan-700 dark:text-cyan-300' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

          <div className="mt-3 shrink-0 rounded-xl border border-slate-200 bg-white dark:border-cyan-400/15 dark:bg-[#0B162B]/65 p-3 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-800 dark:text-teal-300">
              <Activity className="h-3.5 w-3.5" />
              <span>Voice Note</span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
              Subtle breathing, glow, and audio pulse motion. Preserves original Doctor FAIZA artwork verbatim.
            </p>
          </div>
        </nav>

        {/* Center workspace */}
        {activeTab === 'consult' ? (
          /* Dedicated locked flex column so chat messages scroll independently and composer stays pinned */
          <main className="flex min-w-0 min-h-0 flex-1 flex-col gap-2.5 overflow-hidden">
            {/* Collapsible Doctor FAIZA visual stage — automatically hides on mobile when keyboard opens */}
            <div className="shrink-0 max-lg:[[data-keyboard-open='true']_&]:hidden rounded-2xl border border-slate-200 bg-gradient-to-b from-white to-cyan-50/40 dark:border-cyan-400/20 dark:from-[#0B162B]/80 dark:to-[#060D1A]/85 px-2 transition-all overflow-hidden">
              <div className="flex items-center justify-between px-2 pt-1.5">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Doctor FAIZA Companion
                </span>
                <button
                  type="button"
                  onClick={() => setAvatarCollapsed((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-cyan-700 hover:bg-cyan-100/70 dark:text-cyan-300 dark:hover:bg-cyan-500/15"
                >
                  {avatarCollapsed ? (
                    <>
                      Show <ChevronDown className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <>
                      Compact <ChevronUp className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              </div>
              {!avatarCollapsed && (
                <DoctorCharacter
                  state={characterState}
                  audioLevel={audioLevel}
                  sizePercent={settings.characterSize}
                  positionX={settings.characterPositionX}
                  positionY={settings.characterPositionY}
                  animationIntensity={settings.animationIntensity}
                  mini
                />
              )}
            </div>

            <DoctorConsultationPanel
              sessionId={sessionId}
              messages={messages}
              language={settings.language}
              saveHistory={settings.saveHistory}
              documentContext={documentContext}
              onClearDocumentContext={() => setDocumentContext(null)}
              externalPrompt={voicePrompt}
              onExternalPromptConsumed={() => setVoicePrompt(null)}
              onMessagesChange={setMessages}
              onSessionIdChange={setSessionId}
              onTopicDetected={setActiveTopic}
              onEmergencyChange={setEmergency}
              onCharacterStateChange={setCharacterState}
              onNewSession={handleNewSession}
              onHistoryRefresh={() => void loadBootstrap()}
              onSpeakReply={handleSpeakReply}
              autoSpeakReplies={settings.autoSpeakReplies}
              savedScrollTop={chatScrollTopRef.current}
              onScrollPositionChange={(pos) => {
                chatScrollTopRef.current = pos;
              }}
            />
          </main>
        ) : (
          /* Independent scrollable workspace for all structured medical modules */
          <main
            ref={panelScrollRef}
            className="min-w-0 min-h-0 overflow-y-auto overscroll-contain pr-0.5 sm:pr-1 pb-4 space-y-4"
          >
            {/* Compact character bar on voice tab so user sees live audio reactivity */}
            {activeTab === 'voice' && (
              <div className="rounded-2xl border border-slate-200 bg-gradient-to-b from-white to-cyan-50/40 dark:border-cyan-400/20 dark:from-[#0B162B]/80 dark:to-[#060D1A]/85 px-2 pt-2">
                <DoctorCharacter
                  state={characterState}
                  audioLevel={audioLevel}
                  sizePercent={settings.characterSize}
                  positionX={settings.characterPositionX}
                  positionY={settings.characterPositionY}
                  animationIntensity={settings.animationIntensity}
                  compact
                />
              </div>
            )}

            {/* Mobile collapsible insights drawer inside scrollable panel */}
            <div className="lg:hidden print:hidden">
              <button
                type="button"
                onClick={() => setInsightsOpenMobile((prev) => !prev)}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white dark:border-cyan-400/20 dark:bg-[#0B162B]/85 px-4 py-2.5 text-xs font-medium text-slate-800 dark:text-cyan-100"
              >
                <span>Quick Tools & Emergency 999</span>
                {insightsOpenMobile ? (
                  <ChevronUp className="h-4 w-4 text-cyan-700 dark:text-cyan-300" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-cyan-700 dark:text-cyan-300" />
                )}
              </button>
              {insightsOpenMobile && (
                <div className="mt-3">
                  <MedicalInsightsPanel
                    activeTopic={activeTopic}
                    profile={profile}
                    sessionCount={history.length}
                    savedReportsCount={savedReports.length}
                    saveHistory={settings.saveHistory}
                    onNavigateTab={(tab) => {
                      switchTab(tab);
                      setInsightsOpenMobile(false);
                    }}
                  />
                </div>
              )}
            </div>

            {activeTab === 'prescriptions' && (
              <PrescriptionReaderPanel
                language={settings.language}
                onCharacterStateChange={setCharacterState}
                onSpeakReply={handleSpeakReply}
                onAttachToChat={handleAttachToChat}
                onReportsUpdated={setSavedReports}
                onRemindersUpdated={setReminders}
              />
            )}

            {activeTab === 'research' && (
              <MedicalResearchPanel
                language={settings.language}
                onCharacterStateChange={setCharacterState}
                onAttachToChat={handleAttachToChat}
                onReportsUpdated={setSavedReports}
              />
            )}

            {activeTab === 'symptoms' && (
              <SymptomChecker
                language={settings.language}
                onCharacterStateChange={setCharacterState}
                onEmergencyChange={setEmergency}
              />
            )}

            {activeTab === 'reports' && (
              <MedicalReportAnalyzer
                language={settings.language}
                onCharacterStateChange={setCharacterState}
                onEmergencyChange={setEmergency}
                onAttachToChat={handleAttachToChat}
                onReportsUpdated={setSavedReports}
              />
            )}

            {activeTab === 'medicines' && (
              <MedicineInfoPanel
                language={settings.language}
                onCharacterStateChange={setCharacterState}
              />
            )}

            {activeTab === 'education' && <HealthEducationPanel />}

            {activeTab === 'saved' && (
              <SavedReportsPanel
                reports={savedReports}
                reminders={reminders}
                onReportsUpdated={setSavedReports}
                onRemindersUpdated={setReminders}
              />
            )}

            {activeTab === 'image' && (
              <MedicalImagePanel
                language={settings.language}
                onCharacterStateChange={setCharacterState}
                onEmergencyChange={setEmergency}
              />
            )}

            {activeTab === 'voice' && (
              <DoctorVoicePanel
                language={settings.language}
                voiceName={settings.voiceName}
                voiceRate={settings.voiceRate}
                isSpeaking={isSpeaking}
                lastAssistantText={lastAssistantText}
                onLanguageChange={(lang) => setSettings((s) => ({ ...s, language: lang }))}
                onTranscriptFinal={handleVoiceTranscript}
                onListeningChange={(listening) =>
                  setCharacterState(listening ? 'LISTENING' : 'IDLE')
                }
                onAudioLevelChange={setAudioLevel}
                onSpeakingChange={(speaking) => {
                  setIsSpeaking(speaking);
                  setCharacterState(speaking ? 'SPEAKING' : 'IDLE');
                }}
              />
            )}

            {activeTab === 'profile' && (
              <HealthProfilePanel profile={profile} onProfileChange={setProfile} />
            )}

            {activeTab === 'history' && (
              <MedicalHistoryPanel
                sessions={history}
                activeSessionId={sessionId}
                onSelectSession={handleSelectSession}
                onHistoryChanged={setHistory}
              />
            )}

            {activeTab === 'settings' && (
              <DoctorSettingsPanel
                settings={settings}
                onSettingsChange={setSettings}
                onAllDataDeleted={() => {
                  setSettings({ ...DOCTOR_DEFAULT_SETTINGS });
                  setProfile({ ...EMPTY_DOCTOR_HEALTH_PROFILE });
                  setHistory([]);
                  setSavedReports([]);
                  setReminders([]);
                  setDocumentContext(null);
                  handleNewSession();
                }}
              />
            )}
          </main>
        )}

        {/* Right Health Insights Rail (Desktop — independent scroll) */}
        <div className="hidden lg:block min-h-0 overflow-y-auto overscroll-contain pr-0.5 pb-4">
          <MedicalInsightsPanel
            activeTopic={activeTopic}
            profile={profile}
            sessionCount={history.length}
            savedReportsCount={savedReports.length}
            saveHistory={settings.saveHistory}
            onNavigateTab={switchTab}
          />
        </div>
      </div>

      {/* Mobile "More" Drawer Sheet */}
      {moreMenuOpenMobile && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/45 backdrop-blur-xs">
          <button
            type="button"
            aria-label="Close menu"
            className="flex-1"
            onClick={() => setMoreMenuOpenMobile(false)}
          />
          <div className="rounded-t-2xl border-t border-slate-200 bg-white dark:border-cyan-400/20 dark:bg-[#0B162B] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                More Medical Sections
              </span>
              <button
                type="button"
                onClick={() => setMoreMenuOpenMobile(false)}
                className="text-xs font-medium text-cyan-700 dark:text-cyan-300"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {NAV_ITEMS.filter((n) => !MOBILE_PRIMARY_TABS.includes(n.id)).map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => switchTab(item.id)}
                    className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3 text-xs font-medium ${
                      active
                        ? 'border-cyan-500/50 bg-cyan-50 text-cyan-900 dark:border-cyan-400/45 dark:bg-cyan-500/20 dark:text-cyan-50'
                        : 'border-slate-200 bg-slate-50 text-slate-800 dark:border-cyan-400/15 dark:bg-[#060D1A] dark:text-slate-200'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-cyan-700 dark:text-cyan-300" />
                    <span className="truncate">{item.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation inside flex column (NOT fixed!) — hides when keyboard opens */}
      <nav
        aria-label="Mobile Doctor FAIZA navigation"
        className="shrink-0 max-lg:[[data-keyboard-open='true']_&]:hidden border-t border-slate-200 bg-white/95 dark:border-cyan-400/20 dark:bg-[#060D1A]/95 backdrop-blur-md lg:hidden pb-[env(safe-area-inset-bottom)] print:hidden"
      >
        <div className="flex items-center overflow-x-auto px-1.5 py-1 gap-0.5">
          {MOBILE_PRIMARY_TABS.map((id) => {
            const item = NAV_ITEMS.find((n) => n.id === id)!;
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`flex min-h-[46px] min-w-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[10px] font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-cyan-50 text-cyan-800 dark:bg-cyan-500/20 dark:text-cyan-200'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreMenuOpenMobile((v) => !v)}
            className={`flex min-h-[46px] min-w-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[10px] font-medium whitespace-nowrap transition-colors ${
              !MOBILE_PRIMARY_TABS.includes(activeTab)
                ? 'bg-cyan-50 text-cyan-800 dark:bg-cyan-500/20 dark:text-cyan-200'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Settings2 className="h-4 w-4" />
            <span>More</span>
          </button>
        </div>
      </nav>
    </div>
  );
};

export default DoctorModePage;
