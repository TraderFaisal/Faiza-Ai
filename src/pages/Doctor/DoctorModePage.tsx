import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  FileText,
  Image as ImageIcon,
  MessageSquare,
  Mic,
  Pill,
  Settings2,
  Stethoscope,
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
  type DoctorSettings,
  type DoctorThemeId,
  type DoctorTopicId,
} from '../../types/doctor.ts';
import { DoctorCharacter } from '../../components/Doctor/DoctorCharacter.tsx';
import { DoctorConsultationPanel } from '../../components/Doctor/DoctorConsultationPanel.tsx';
import { DoctorSettingsPanel } from '../../components/Doctor/DoctorSettingsPanel.tsx';
import { DoctorVoicePanel } from '../../components/Doctor/DoctorVoicePanel.tsx';
import { HealthProfilePanel } from '../../components/Doctor/HealthProfilePanel.tsx';
import { MedicalEmergencyBanner } from '../../components/Doctor/MedicalEmergencyBanner.tsx';
import { MedicalHistoryPanel } from '../../components/Doctor/MedicalHistoryPanel.tsx';
import { MedicalImagePanel } from '../../components/Doctor/MedicalImagePanel.tsx';
import {
  MedicalInsightsPanel,
  type DoctorTabId,
} from '../../components/Doctor/MedicalInsightsPanel.tsx';
import { MedicalReportAnalyzer } from '../../components/Doctor/MedicalReportAnalyzer.tsx';
import { MedicineInfoPanel } from '../../components/Doctor/MedicineInfoPanel.tsx';
import { SymptomChecker } from '../../components/Doctor/SymptomChecker.tsx';

const NAV_ITEMS: Array<{ id: DoctorTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'consult', label: 'Consult', icon: MessageSquare },
  { id: 'symptoms', label: 'Symptoms', icon: Stethoscope },
  { id: 'reports', label: 'Lab Reports', icon: FileText },
  { id: 'medicines', label: 'Medicines', icon: Pill },
  { id: 'image', label: 'Image Info', icon: ImageIcon },
  { id: 'voice', label: 'Voice', icon: Mic },
  { id: 'profile', label: 'Health Profile', icon: UserCheck },
  { id: 'history', label: 'History', icon: ClipboardList },
  { id: 'settings', label: 'Settings', icon: Settings2 },
];

const THEME_BG: Record<DoctorThemeId, string> = {
  clinical_cyan: 'bg-[#060D1A] bg-[radial-gradient(ellipse_at_top,rgba(6,182,212,0.12),transparent_60%)]',
  deep_navy: 'bg-[#040914] bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.10),transparent_62%)]',
  teal_hud: 'bg-[#051117] bg-[radial-gradient(ellipse_at_top,rgba(20,184,166,0.14),transparent_60%)]',
};

function makeSessionId(): string {
  return `doc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export const DoctorModePage: React.FC = () => {
  const { setActivePage, setAvatarMode } = useFaiza();

  const [activeTab, setActiveTab] = useState<DoctorTabId>('consult');
  const [settings, setSettings] = useState<DoctorSettings>({ ...DOCTOR_DEFAULT_SETTINGS });
  const [profile, setProfile] = useState<DoctorHealthProfile>({ ...EMPTY_DOCTOR_HEALTH_PROFILE });
  const [history, setHistory] = useState<DoctorConsultationSession[]>([]);
  const [sessionId, setSessionId] = useState<string>(() => makeSessionId());
  const [messages, setMessages] = useState<DoctorMessage[]>([]);
  const [activeTopic, setActiveTopic] = useState<DoctorTopicId>('general');
  const [emergency, setEmergency] = useState<DoctorEmergencyAssessment | null>(null);
  const [characterState, setCharacterState] = useState<DoctorCharacterState>('IDLE');
  const [audioLevel, setAudioLevel] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [insightsOpenMobile, setInsightsOpenMobile] = useState(false);
  const [voicePrompt, setVoicePrompt] = useState<{ id: number; text: string } | null>(null);

  const loadBootstrap = useCallback(async () => {
    try {
      const data = await doctorClient.bootstrap();
      setSettings(data.settings);
      setProfile(data.profile);
      setHistory(data.history);
    } catch {
      // Unauthenticated or transient load error — keep defaults safely
    }
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  const handleSpeakReply = useCallback(
    (text: string) => {
      faizaVoicePlayer.unlockAudio();
      void faizaVoicePlayer.speak({
        text,
        voiceId: settings.voiceName || 'Aoede',
        speed: settings.voiceRate || 1,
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
    setActiveTab('consult');
  };

  const handleNewSession = () => {
    setSessionId(makeSessionId());
    setMessages([]);
    setActiveTopic('general');
    setEmergency(null);
    setCharacterState('IDLE');
  };

  const handleVoiceTranscript = (text: string) => {
    setActiveTab('consult');
    setVoicePrompt({ id: Date.now(), text });
  };

  const lastAssistantText = [...messages]
    .reverse()
    .find((m) => m.role === 'assistant' && m.content.trim())?.content;

  return (
    <div className={`min-h-screen w-full text-slate-100 ${THEME_BG[settings.theme]} pb-20 lg:pb-6`}>
      {/* Top clinical bar */}
      <header className="sticky top-0 z-30 border-b border-cyan-400/15 bg-[#060D1A]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-400/35 bg-cyan-500/15">
              <Stethoscope className="h-5 w-5 text-cyan-300" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm sm:text-base font-semibold tracking-tight text-slate-100">
                FAIZA Doctor Mode
              </h1>
              <p className="truncate text-[11px] text-slate-400">
                Educational health guidance · Not a licensed medical diagnosis
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setAvatarMode('ai_orb');
                setActivePage('hud');
              }}
              className="rounded-lg border border-cyan-400/20 bg-[#0B162B] px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-400/45 whitespace-nowrap"
            >
              Back to HUD
            </button>
          </div>
        </div>
      </header>

      {/* Global emergency warning if active */}
      {emergency?.isEmergency && (
        <div className="mx-auto max-w-[1600px] px-4 pt-3">
          <MedicalEmergencyBanner
            emergency={emergency}
            onDismiss={emergency.severity === 'CRITICAL' ? undefined : () => setEmergency(null)}
          />
        </div>
      )}

      {/* Main 3-column desktop grid / responsive mobile stack */}
      <div className="mx-auto grid max-w-[1600px] grid-cols-1 lg:grid-cols-[210px_minmax(0,1fr)_270px] gap-4 px-4 pt-4">
        {/* Left Medical Navigation (Desktop) */}
        <nav aria-label="Doctor Mode navigation" className="hidden lg:block space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-cyan-400/45 bg-cyan-500/20 text-cyan-50'
                    : 'border-transparent text-slate-300 hover:border-cyan-400/15 hover:bg-[#0B162B]/80 hover:text-slate-100'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-cyan-300' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="mt-4 rounded-xl border border-cyan-400/15 bg-[#0B162B]/65 p-3 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-teal-300">
              <Activity className="h-3.5 w-3.5" />
              <span>Voice Note</span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-400">
              Character uses subtle breathing, glow, and audio pulse motion rather than facial lip-sync.
            </p>
          </div>
        </nav>

        {/* Center: Character Stage + Active Module */}
        <main className="min-w-0 space-y-4">
          <div className="rounded-2xl border border-cyan-400/20 bg-gradient-to-b from-[#0B162B]/70 to-[#060D1A]/85 px-2 pt-2 backdrop-blur-md">
            <DoctorCharacter
              state={characterState}
              audioLevel={audioLevel}
              sizePercent={settings.characterSize}
              positionX={settings.characterPositionX}
              positionY={settings.characterPositionY}
              animationIntensity={settings.animationIntensity}
              compact={activeTab !== 'consult' && activeTab !== 'voice'}
            />
          </div>

          {/* Mobile collapsible Insights toggle */}
          <div className="lg:hidden">
            <button
              type="button"
              onClick={() => setInsightsOpenMobile((prev) => !prev)}
              className="flex w-full items-center justify-between rounded-xl border border-cyan-400/20 bg-[#0B162B]/85 px-4 py-2.5 text-xs font-medium text-cyan-100"
            >
              <span>Health Insights & Quick Tools</span>
              {insightsOpenMobile ? (
                <ChevronUp className="h-4 w-4 text-cyan-300" />
              ) : (
                <ChevronDown className="h-4 w-4 text-cyan-300" />
              )}
            </button>
            {insightsOpenMobile && (
              <div className="mt-3">
                <MedicalInsightsPanel
                  activeTopic={activeTopic}
                  profile={profile}
                  sessionCount={history.length}
                  saveHistory={settings.saveHistory}
                  onNavigateTab={(tab) => {
                    setActiveTab(tab);
                    setInsightsOpenMobile(false);
                  }}
                />
              </div>
            )}
          </div>

          {/* Active workspace view */}
          {activeTab === 'consult' && (
            <DoctorConsultationPanel
              sessionId={sessionId}
              messages={messages}
              language={settings.language}
              saveHistory={settings.saveHistory}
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
            />
          )}

          {activeTab === 'medicines' && (
            <MedicineInfoPanel
              language={settings.language}
              onCharacterStateChange={setCharacterState}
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
                handleNewSession();
              }}
            />
          )}
        </main>

        {/* Right Health Insights Rail (Desktop) */}
        <div className="hidden lg:block">
          <MedicalInsightsPanel
            activeTopic={activeTopic}
            profile={profile}
            sessionCount={history.length}
            saveHistory={settings.saveHistory}
            onNavigateTab={setActiveTab}
          />
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile Doctor Mode navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-cyan-400/20 bg-[#060D1A]/95 backdrop-blur-md lg:hidden"
      >
        <div className="flex items-center overflow-x-auto px-2 py-1.5 gap-1">
          {NAV_ITEMS.slice(0, 6).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[44px] min-w-[60px] flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-[10px] font-medium whitespace-nowrap transition-colors ${
                  active ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setActiveTab(activeTab === 'settings' ? 'profile' : 'settings')}
            className={`flex min-h-[44px] min-w-[56px] flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-[10px] font-medium whitespace-nowrap transition-colors ${
              activeTab === 'settings' || activeTab === 'profile' || activeTab === 'history'
                ? 'bg-cyan-500/20 text-cyan-200'
                : 'text-slate-400 hover:text-slate-200'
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
