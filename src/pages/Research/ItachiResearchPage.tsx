import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { ItachiSharinganHUD, type HudLiveTelemetry } from '../../components/Research/ItachiSharinganHUD.tsx';
import {
  deleteLocalReport,
  loadLocalItachiSettings,
  loadLocalSavedReports,
  loadPrivateCharacterImage,
  saveLocalItachiSettings,
  saveLocalReport,
} from '../../services/research/characterStorage.ts';
import { researchClient } from '../../services/research/researchClient.ts';
import {
  DEFAULT_ITACHI_RESEARCH_SETTINGS,
  normalizeItachiResearchSettings,
  type ItachiResearchSettings,
  type ResearchFollowUpMessage,
  type ResearchReport,
  type SavedResearchReportSummary,
} from '../../types/research.ts';

const PENDING_TOPIC_KEY = 'faiza_pending_research_topic_v1';

export const ItachiResearchPage: React.FC = () => {
  const {
    firebaseUser,
    setActivePage,
    speakText,
    stopSpeaking,
    isSpeaking,
    health,
    audioLevel,
    continuousVoiceActive,
    liveUserTranscript,
    toggleContinuousVoice,
    gmailConnected,
    openGmailHub,
    conversations,
    memories,
    assistantItems,
    preferences,
  } = useFaiza();
  const userKey = firebaseUser?.uid || null;

  const [settings, setSettings] = useState<ItachiResearchSettings>(() =>
    loadLocalItachiSettings(userKey)
  );
  const [characterImageUrl, setCharacterImageUrl] = useState<string | null>(null);
  const [report, setReport] = useState<ResearchReport | null>(null);
  const [isResearching, setIsResearching] = useState(false);
  const [researchError, setResearchError] = useState<string | null>(null);
  const [savedReports, setSavedReports] = useState<SavedResearchReportSummary[]>(() =>
    loadLocalSavedReports(userKey)
  );
  const [followUps, setFollowUps] = useState<ResearchFollowUpMessage[]>([]);
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const runResearch = useCallback(async (topic: string) => {
    const clean = topic.trim();
    if (!clean) return;
    setIsResearching(true);
    setResearchError(null);
    setFollowUps([]);
    setFollowUpError(null);
    try {
      const nextReport = await researchClient.runResearch(clean);
      setReport(nextReport);
    } catch (err) {
      setResearchError(err instanceof Error ? err.message : 'Research request failed.');
    } finally {
      setIsResearching(false);
    }
  }, []);

  // Load private character image, settings, and saved reports
  useEffect(() => {
    let cancelled = false;
    setSettings(loadLocalItachiSettings(userKey));
    setSavedReports(loadLocalSavedReports(userKey));

    void loadPrivateCharacterImage(userKey).then((stored) => {
      if (!cancelled) {
        setCharacterImageUrl(stored?.dataUrl || null);
      }
    });

    void researchClient.getSettings().then((remote) => {
      if (!cancelled && remote) {
        const merged = saveLocalItachiSettings(
          normalizeItachiResearchSettings({ ...DEFAULT_ITACHI_RESEARCH_SETTINGS, ...remote }),
          userKey
        );
        setSettings(merged);
      }
    });

    void researchClient
      .listSavedReports()
      .then((remoteReports) => {
        if (!cancelled && Array.isArray(remoteReports) && remoteReports.length > 0) {
          setSavedReports(remoteReports);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [userKey]);

  // Listen for live updates triggered from SettingsPage or voice commands
  useEffect(() => {
    const onSettingsUpdated = (e: Event) => {
      const detail = (e as CustomEvent<ItachiResearchSettings>).detail;
      if (detail) setSettings(normalizeItachiResearchSettings(detail));
    };
    const onCharacterUpdated = () => {
      void loadPrivateCharacterImage(userKey).then((stored) => {
        setCharacterImageUrl(stored?.dataUrl || null);
      });
    };
    const onRunTopicEvent = (e: Event) => {
      const topic = (e as CustomEvent<string>).detail;
      if (typeof topic === 'string' && topic.trim()) {
        try {
          window.sessionStorage.removeItem(PENDING_TOPIC_KEY);
        } catch {
          // ignore
        }
        void runResearch(topic.trim());
      }
    };

    window.addEventListener('faiza:itachi-settings-updated', onSettingsUpdated);
    window.addEventListener('faiza:itachi-character-updated', onCharacterUpdated);
    window.addEventListener('faiza:run-research', onRunTopicEvent);
    return () => {
      window.removeEventListener('faiza:itachi-settings-updated', onSettingsUpdated);
      window.removeEventListener('faiza:itachi-character-updated', onCharacterUpdated);
      window.removeEventListener('faiza:run-research', onRunTopicEvent);
    };
  }, [runResearch, userKey]);

  // Consume pending topic queued from chat/voice command before page mounted
  useEffect(() => {
    try {
      const pending = window.sessionStorage.getItem(PENDING_TOPIC_KEY);
      if (pending && pending.trim()) {
        window.sessionStorage.removeItem(PENDING_TOPIC_KEY);
        void runResearch(pending.trim());
      }
    } catch {
      // ignore
    }
  }, [runResearch]);

  const handleChangeSettings = useCallback((patch: Partial<ItachiResearchSettings>) => {
    setSettings((prev) => normalizeItachiResearchSettings({ ...prev, ...patch }));
  }, []);

  const handleSaveSettings = useCallback(async () => {
    const saved = saveLocalItachiSettings(settingsRef.current, userKey);
    setSettings(saved);
    try {
      await researchClient.saveSettings(saved);
    } catch {
      // local settings already persisted safely
    }
  }, [userKey]);

  const handleSaveReport = useCallback(
    async (target: ResearchReport) => {
      const localNext = saveLocalReport(target, userKey);
      setSavedReports(localNext);
      try {
        const remoteNext = await researchClient.saveReport(target);
        setSavedReports(remoteNext);
      } catch {
        // already saved locally
      }
    },
    [userKey]
  );

  const handleDeleteSavedReport = useCallback(
    async (id: string) => {
      const localNext = deleteLocalReport(id, userKey);
      setSavedReports(localNext);
      try {
        const remoteNext = await researchClient.deleteReport(id);
        setSavedReports(remoteNext);
      } catch {
        // already deleted locally
      }
    },
    [userKey]
  );

  const handleAskFollowUp = useCallback(
    async (question: string) => {
      if (!report) return;
      const userMsg: ResearchFollowUpMessage = {
        id: `fu_u_${Date.now()}`,
        role: 'user',
        content: question,
        createdAt: new Date().toISOString(),
      };
      setFollowUps((prev) => [...prev, userMsg]);
      setFollowUpLoading(true);
      setFollowUpError(null);
      try {
        const result = await researchClient.askFollowUp({
          topic: report.topic,
          question,
          summary: report.summary,
          overview: report.overview,
          keyFindings: report.keyFindings,
        });
        const aiMsg: ResearchFollowUpMessage = {
          id: `fu_a_${Date.now()}`,
          role: 'assistant',
          content: result.answer,
          sourceIds: result.sources.map((s) => s.id),
          createdAt: new Date().toISOString(),
        };
        setFollowUps((prev) => [...prev, aiMsg]);
      } catch (err) {
        setFollowUpError(err instanceof Error ? err.message : 'Follow-up request failed.');
      } finally {
        setFollowUpLoading(false);
      }
    },
    [report]
  );

  const telemetry: HudLiveTelemetry = useMemo(() => {
    const pendingTasks = (assistantItems || []).filter((item) => !item.completed);
    const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
    return {
      coreConnected: isOnline && (!health || health.database !== 'ERROR'),
      micActive: continuousVoiceActive,
      isSpeaking,
      audioLevel,
      liveTranscript: liveUserTranscript || '',
      gmailConnected,
      conversationsCount: (conversations || []).length,
      memoriesCount: (memories || []).length,
      pendingTasksCount: pendingTasks.length,
      nextTaskTitle: pendingTasks[0]?.title || null,
      voiceLabel: preferences.voiceId || 'Kore',
    };
  }, [
    assistantItems,
    audioLevel,
    continuousVoiceActive,
    conversations,
    gmailConnected,
    health,
    isSpeaking,
    liveUserTranscript,
    memories,
    preferences.voiceId,
  ]);

  return (
    <ItachiSharinganHUD
      settings={settings}
      userKey={userKey}
      characterImageUrl={characterImageUrl}
      report={report}
      isResearching={isResearching}
      researchError={researchError}
      savedReports={savedReports}
      followUps={followUps}
      followUpLoading={followUpLoading}
      followUpError={followUpError}
      telemetry={telemetry}
      onRunResearch={(topic) => void runResearch(topic)}
      onClearReport={() => {
        setReport(null);
        setFollowUps([]);
        setFollowUpError(null);
      }}
      onSaveReport={(r) => void handleSaveReport(r)}
      onOpenSavedReport={(item) => {
        setReport(item.report);
        setFollowUps([]);
        setFollowUpError(null);
      }}
      onDeleteSavedReport={(id) => void handleDeleteSavedReport(id)}
      onAskFollowUp={(q) => void handleAskFollowUp(q)}
      onSpeakText={(txt) => void speakText(txt)}
      onStopSpeaking={stopSpeaking}
      onToggleMic={() => void toggleContinuousVoice()}
      onOpenAccountTarget={(target) => {
        if (target === 'gmail') {
          openGmailHub('compose');
        } else if (target === 'browser') {
          setActivePage('browser');
        } else if (target === 'tools') {
          setActivePage('tools');
        } else {
          setActivePage('settings');
        }
      }}
      onChangeSettings={handleChangeSettings}
      onSaveSettings={handleSaveSettings}
      onCharacterChanged={(url, fileName) => {
        setCharacterImageUrl(url);
        setSettings((prev) =>
          saveLocalItachiSettings(
            { ...prev, hasCharacterImage: Boolean(url), characterFileName: fileName },
            userKey
          )
        );
      }}
      onBackHome={() => setActivePage('hud')}
    />
  );
};
