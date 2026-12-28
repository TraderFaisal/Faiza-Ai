import { faizaVoiceManager } from '../voice/speechSynthesis.ts';
import type {
  NotificationIntelligenceSettings,
  NotificationRecord,
  NotificationSummary,
} from '../../types/notificationIntelligence.ts';
import { maskSensitiveContent } from './classifierAndRules.ts';

/**
 * Coordinates spoken notifications & summaries strictly through FAIZA's SINGLE
 * authoritative TTS engine (faizaVoiceManager). Zero duplicate TTS engines.
 */
class VoiceNotificationController {
  private queue: NotificationRecord[] = [];
  private activeIndex = -1;
  private isSpeakingQueue = false;
  private listeners = new Set<() => void>();

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }

  getState() {
    const diag = faizaVoiceManager.getDiagnostics();
    return {
      status: diag.status,
      activeProvider: diag.activeProvider,
      lastError: diag.lastError,
      queueLength: this.queue.length,
      currentIndex: this.activeIndex,
      currentItem: this.activeIndex >= 0 ? this.queue[this.activeIndex] || null : null,
      isSpeakingQueue: this.isSpeakingQueue,
    };
  }

  buildSpokenText(
    record: NotificationRecord,
    settings: Pick<NotificationIntelligenceSettings, 'speakSensitiveContent' | 'voiceLanguage'>
  ): string {
    const isSensitive =
      record.category === 'security' ||
      record.category === 'financial' ||
      record.safetyLevel === 'blocked' ||
      record.wasMasked;

    if (isSensitive && !settings.speakSensitiveContent) {
      if (settings.voiceLanguage === 'bangla') {
        return `${record.appName} থেকে ${record.sender} একটি সংবেদনশীল নোটিফিকেশন পাঠিয়েছেন। নিরাপত্তার জন্য বিস্তারিত পড়া হয়নি।`;
      }
      if (settings.voiceLanguage === 'banglish') {
        return `${record.appName} theke ${record.sender} ekta sensitive notification pathiyechen. Safety er jonno details pora hoyni.`;
      }
      return `Sensitive ${record.category === 'financial' ? 'financial' : 'security'} notification from ${record.sender} on ${record.appName}. Details hidden for privacy.`;
    }

    const safeMessage = maskSensitiveContent(record.messagePreview, true).maskedText.slice(0, 220);
    if (settings.voiceLanguage === 'bangla') {
      return `${record.appName} থেকে ${record.sender}: ${safeMessage}`;
    }
    if (settings.voiceLanguage === 'banglish') {
      return `${record.appName} theke ${record.sender}: ${safeMessage}`;
    }
    return `${record.appName} from ${record.sender}: ${safeMessage}`;
  }

  async speakSingle(
    record: NotificationRecord,
    settings: Pick<NotificationIntelligenceSettings, 'speakSensitiveContent' | 'voiceLanguage' | 'voiceSpeed' | 'voiceId'>
  ): Promise<void> {
    this.queue = [record];
    this.activeIndex = 0;
    this.isSpeakingQueue = false;
    this.emit();
    const text = this.buildSpokenText(record, settings);
    await faizaVoiceManager.speak({
      text,
      voiceId: settings.voiceId,
      speed: settings.voiceSpeed,
      allowReplay: true,
      modeLabel: 'notification_intelligence',
      onEnd: () => {
        this.activeIndex = -1;
        this.emit();
      },
      onError: () => {
        this.activeIndex = -1;
        this.emit();
      },
    });
  }

  async speakQueue(
    records: NotificationRecord[],
    settings: Pick<NotificationIntelligenceSettings, 'speakSensitiveContent' | 'voiceLanguage' | 'voiceSpeed' | 'voiceId'>
  ): Promise<void> {
    // Priority-ordered speaking: urgent -> high -> normal -> low
    const rank: Record<string, number> = { urgent: 0, high: 1, normal: 2, low: 3, silent: 4 };
    this.queue = [...records]
      .sort((a, b) => (rank[a.priority] ?? 3) - (rank[b.priority] ?? 3))
      .slice(0, 8);
    if (this.queue.length === 0) return;

    this.activeIndex = 0;
    this.isSpeakingQueue = true;
    this.emit();
    await this.playCurrent(settings);
  }

  private async playCurrent(
    settings: Pick<NotificationIntelligenceSettings, 'speakSensitiveContent' | 'voiceLanguage' | 'voiceSpeed' | 'voiceId'>
  ): Promise<void> {
    const item = this.queue[this.activeIndex];
    if (!item || !this.isSpeakingQueue) {
      this.isSpeakingQueue = false;
      this.activeIndex = -1;
      this.emit();
      return;
    }
    const text = this.buildSpokenText(item, settings);
    await faizaVoiceManager.speak({
      text,
      voiceId: settings.voiceId,
      speed: settings.voiceSpeed,
      allowReplay: true,
      modeLabel: 'notification_intelligence_queue',
      onEnd: () => {
        if (!this.isSpeakingQueue) return;
        this.activeIndex += 1;
        if (this.activeIndex < this.queue.length) {
          void this.playCurrent(settings);
        } else {
          this.isSpeakingQueue = false;
          this.activeIndex = -1;
          this.emit();
        }
      },
      onError: () => {
        this.isSpeakingQueue = false;
        this.activeIndex = -1;
        this.emit();
      },
    });
  }

  async speakSummary(
    summary: NotificationSummary,
    settings: Pick<NotificationIntelligenceSettings, 'voiceSpeed' | 'voiceId'>
  ): Promise<void> {
    this.queue = [];
    this.activeIndex = -1;
    this.isSpeakingQueue = false;
    this.emit();
    const parts = [
      summary.headline,
      summary.urgentAlerts.length > 0 ? `Urgent: ${summary.urgentAlerts.slice(0, 2).join('. ')}` : '',
      summary.importantMessages.length > 0 ? `Important: ${summary.importantMessages.slice(0, 2).join('. ')}` : '',
      summary.suggestedActions.length > 0 ? `Suggested: ${summary.suggestedActions.slice(0, 2).join('. ')}` : '',
    ].filter(Boolean);
    await faizaVoiceManager.speak({
      text: parts.join(' '),
      voiceId: settings.voiceId,
      speed: settings.voiceSpeed,
      allowReplay: true,
      modeLabel: 'notification_summary',
      onEnd: () => this.emit(),
      onError: () => this.emit(),
    });
  }

  skipNext(
    settings: Pick<NotificationIntelligenceSettings, 'speakSensitiveContent' | 'voiceLanguage' | 'voiceSpeed' | 'voiceId'>
  ): void {
    faizaVoiceManager.stop();
    if (!this.isSpeakingQueue || this.activeIndex + 1 >= this.queue.length) {
      this.isSpeakingQueue = false;
      this.activeIndex = -1;
      this.emit();
      return;
    }
    this.activeIndex += 1;
    this.emit();
    void this.playCurrent(settings);
  }

  pause(): void {
    faizaVoiceManager.pause();
    this.emit();
  }

  resume(): void {
    faizaVoiceManager.resume();
    this.emit();
  }

  stop(): void {
    this.isSpeakingQueue = false;
    this.queue = [];
    this.activeIndex = -1;
    faizaVoiceManager.stop();
    this.emit();
  }
}

export const voiceNotificationController = new VoiceNotificationController();
