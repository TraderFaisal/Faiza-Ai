import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  ListMusic,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  Volume2,
  X,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';

interface YTPlayerInstance {
  loadVideoById: (videoId: string) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  setVolume: (vol: number) => void;
  getPlayerState: () => number;
  destroy: () => void;
}

interface YTGlobal {
  Player: new (
    el: HTMLElement | string,
    opts: {
      videoId: string;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: (e: { target: YTPlayerInstance }) => void;
        onStateChange?: (e: { data: number; target: YTPlayerInstance }) => void;
        onError?: () => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState?: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTGlobal> | null = null;

function loadYouTubeIframeApi(): Promise<YTGlobal> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTGlobal>((resolve, reject) => {
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      if (window.YT?.Player) resolve(window.YT);
    };

    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => reject(new Error('Failed to load YouTube Player API'));
      document.head.appendChild(script);
    }

    setTimeout(() => {
      if (window.YT?.Player) resolve(window.YT);
    }, 5000);
  });

  return ytApiPromise;
}

export const MediaPlayerDock: React.FC = () => {
  const {
    mediaState,
    setMediaState,
    playYouTubeTrack,
    controlMedia,
    closeMediaPlayer,
    pendingOpenUrl,
    dismissPendingUrl,
    youtubePickerData,
    dismissYoutubePicker,
    isSpeaking,
  } = useFaiza();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const playerReadyRef = useRef(false);
  const currentVideoIdRef = useRef<string>('');
  const mediaStateRef = useRef(mediaState);
  mediaStateRef.current = mediaState;

  const [minimized, setMinimized] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const [playerError, setPlayerError] = useState<string | null>(null);

  const currentVideo = mediaState.queue[mediaState.currentIndex] || null;

  // Initialize / update YouTube IFrame Player
  useEffect(() => {
    if (!mediaState.visible || !currentVideo) {
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore
        }
        playerRef.current = null;
        playerReadyRef.current = false;
        currentVideoIdRef.current = '';
      }
      return;
    }

    let cancelled = false;
    setPlayerError(null);

    const mountPlayer = async () => {
      try {
        const YT = await loadYouTubeIframeApi();
        if (cancelled || !containerRef.current) return;

        if (playerRef.current && playerReadyRef.current) {
          if (currentVideoIdRef.current !== currentVideo.videoId) {
            currentVideoIdRef.current = currentVideo.videoId;
            playerRef.current.loadVideoById(currentVideo.videoId);
            playerRef.current.setVolume(mediaStateRef.current.volume);
          }
          return;
        }

        // Create clean target node inside containerRef so React doesn't lose ref ownership
        containerRef.current.innerHTML = '';
        const mountNode = document.createElement('div');
        mountNode.className = 'w-full h-full';
        containerRef.current.appendChild(mountNode);

        currentVideoIdRef.current = currentVideo.videoId;

        playerRef.current = new YT.Player(mountNode, {
          videoId: currentVideo.videoId,
          playerVars: {
            autoplay: 1,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (e) => {
              if (cancelled) return;
              playerReadyRef.current = true;
              e.target.setVolume(mediaStateRef.current.volume);
              e.target.playVideo();

              // Verify if browser autoplay policy paused unmuted playback
              setTimeout(() => {
                if (cancelled || !playerRef.current) return;
                try {
                  const st = playerRef.current.getPlayerState();
                  if (st !== 1 && st !== 3 && !mediaStateRef.current.isPaused) {
                    setMediaState((prev) => ({
                      ...prev,
                      autoplayBlocked: true,
                      isPlaying: false,
                    }));
                  }
                } catch {
                  // ignore
                }
              }, 1400);
            },
            onStateChange: (e) => {
              if (cancelled) return;
              // 1 = PLAYING, 2 = PAUSED, 0 = ENDED
              if (e.data === 1) {
                setMediaState((prev) => ({
                  ...prev,
                  isPlaying: true,
                  isPaused: false,
                  autoplayBlocked: false,
                }));
              } else if (e.data === 2) {
                setMediaState((prev) => ({
                  ...prev,
                  isPlaying: false,
                  isPaused: true,
                }));
              } else if (e.data === 0) {
                const st = mediaStateRef.current;
                if (st.repeat) {
                  e.target.playVideo();
                } else if (st.queue.length > 1) {
                  controlMedia('next');
                } else {
                  setMediaState((prev) => ({ ...prev, isPlaying: false, isPaused: false }));
                }
              }
            },
            onError: () => {
              if (!cancelled) {
                setPlayerError('Video embed unavailable — try Next track or Open on YouTube.');
                setMediaState((prev) => ({ ...prev, isPlaying: false }));
              }
            },
          },
        });
      } catch {
        if (!cancelled) {
          setPlayerError('Could not initialize embedded YouTube player.');
        }
      }
    };

    void mountPlayer();

    return () => {
      cancelled = true;
    };
  }, [controlMedia, currentVideo?.videoId, mediaState.visible, setMediaState]);

  // Execute voice/tool media control signals on the live YT Player
  useEffect(() => {
    const sig = mediaState.commandSignal;
    if (!sig || !playerRef.current || !playerReadyRef.current) return;
    try {
      if (sig.command === 'pause') playerRef.current.pauseVideo();
      else if (sig.command === 'resume') playerRef.current.playVideo();
      else if (sig.command === 'stop') playerRef.current.stopVideo();
      else if (
        sig.command === 'volume_up' ||
        sig.command === 'volume_down' ||
        sig.command === 'set_volume'
      ) {
        if (typeof sig.volume === 'number') playerRef.current.setVolume(sig.volume);
      }
    } catch {
      // ignore if iframe is still initializing
    }
  }, [mediaState.commandSignal]);

  // Duck player volume gently while FAIZA is speaking aloud
  useEffect(() => {
    if (!playerRef.current || !playerReadyRef.current) return;
    try {
      const targetVol = isSpeaking ? Math.min(18, mediaState.volume) : mediaState.volume;
      playerRef.current.setVolume(targetVol);
    } catch {
      // ignore
    }
  }, [isSpeaking, mediaState.volume]);

  return (
    <>
      {/* SAFE EXTERNAL LINK / OPEN URL ACTION CARD */}
      {pendingOpenUrl && (
        <div
          role="region"
          aria-label="Open Website Action"
          className="fixed bottom-20 left-3 sm:left-6 z-40 max-w-sm rounded-2xl border border-[#77DDF7]/45 bg-[#090F22]/95 backdrop-blur-xl p-3.5 shadow-[0_0_32px_rgba(119,221,247,0.24)] text-[#EAF0FA]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-mono text-[#77DDF7]">WEBSITE READY</p>
              <p className="text-xs font-semibold truncate mt-0.5">
                {pendingOpenUrl.title || pendingOpenUrl.url}
              </p>
              <p className="text-[11px] text-[#8E9BB2] truncate">{pendingOpenUrl.url}</p>
            </div>
            <button
              type="button"
              onClick={dismissPendingUrl}
              aria-label="Dismiss link"
              className="p-1 text-[#8E9BB2] hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="mt-2.5 flex items-center justify-end gap-2">
            <a
              href={pendingOpenUrl.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={dismissPendingUrl}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#77DDF7] text-[#070911] hover:bg-[#99e6fa]"
            >
              <span>Open Link</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      )}

      {/* YOUTUBE SEARCH RESULTS PICKER CARD */}
      {youtubePickerData && youtubePickerData.videos.length > 0 && (
        <div
          role="region"
          aria-label="YouTube Search Results"
          className="fixed bottom-20 left-3 sm:left-6 z-40 w-[min(92vw,370px)] rounded-2xl border border-[#B78CFF]/45 bg-[#090F22]/95 backdrop-blur-xl shadow-[0_0_36px_rgba(183,140,255,0.25)] overflow-hidden text-[#EAF0FA]"
        >
          <div className="px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between bg-[#070B18]">
            <div className="min-w-0">
              <p className="text-[10px] font-mono text-[#77DDF7]">YOUTUBE RESULTS</p>
              <p className="text-xs font-semibold truncate">{youtubePickerData.query || 'Videos'}</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={youtubePickerData.searchUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Open search on YouTube"
                className="p-1.5 rounded-lg text-[#8E9BB2] hover:text-[#77DDF7]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={dismissYoutubePicker}
                aria-label="Close YouTube results"
                className="p-1.5 rounded-lg text-[#8E9BB2] hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto divide-y divide-white/10">
            {youtubePickerData.videos.map((v) => (
              <button
                key={v.videoId}
                type="button"
                onClick={() => playYouTubeTrack(v, youtubePickerData.videos, youtubePickerData.query)}
                className="w-full p-2.5 flex items-center gap-2.5 text-left hover:bg-white/5 transition-colors"
              >
                {v.thumbnailUrl ? (
                  <img
                    src={v.thumbnailUrl}
                    alt={v.title}
                    className="w-16 h-10 object-cover rounded-lg border border-white/10 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-10 rounded-lg border border-white/10 bg-white/5 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-[#EAF0FA] line-clamp-1">{v.title}</p>
                  <p className="text-[11px] text-[#8E9BB2] truncate">
                    {v.channel}
                    {v.duration ? ` · ${v.duration}` : ''}
                  </p>
                </div>
                <Play className="w-4 h-4 text-[#77DDF7] shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* EMBEDDED YOUTUBE MEDIA PLAYER DOCK */}
      {mediaState.visible && currentVideo && (
        <aside
          aria-label="FAIZA Media Player"
          className="fixed bottom-20 left-3 sm:left-6 z-40 w-[min(92vw,340px)] rounded-2xl border border-[#77DDF7]/45 bg-[#080E20]/95 backdrop-blur-xl shadow-[0_0_40px_rgba(119,221,247,0.22)] overflow-hidden text-[#EAF0FA]"
        >
          {/* Header */}
          <div className="px-3.5 py-2 border-b border-white/10 flex items-center justify-between gap-2 bg-[#060A16]">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  mediaState.isPlaying ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
              />
              <p className="font-mono text-[10px] tracking-wider text-[#77DDF7] truncate">
                {mediaState.isPlaying
                  ? 'NOW PLAYING'
                  : mediaState.autoplayBlocked
                    ? 'TAP PLAY TO START'
                    : 'PAUSED'}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setShowQueue((v) => !v)}
                aria-label="Toggle queue"
                title="Queue"
                className={`p-1 rounded-md ${
                  showQueue ? 'text-[#77DDF7]' : 'text-[#8E9BB2] hover:text-white'
                }`}
              >
                <ListMusic className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setMinimized((v) => !v)}
                aria-label={minimized ? 'Expand player' : 'Minimize player'}
                className="p-1 rounded-md text-[#8E9BB2] hover:text-white"
              >
                {minimized ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={closeMediaPlayer}
                aria-label="Close media player"
                className="p-1 rounded-md text-[#8E9BB2] hover:text-rose-300"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Embedded YouTube IFrame Container (kept mounted even when minimized so audio keeps playing) */}
          <div className={minimized ? 'h-0 overflow-hidden' : 'p-2.5 pb-1'}>
            <div
              ref={containerRef}
              className="w-full aspect-video rounded-xl overflow-hidden bg-black border border-white/10"
            />
          </div>

          {/* Track Meta + Honest Autoplay/Error Notices */}
          <div className="px-3.5 py-2 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">{currentVideo.title}</p>
                <p className="text-[11px] text-[#8E9BB2] truncate">
                  {currentVideo.channel}
                  {currentVideo.duration ? ` · ${currentVideo.duration}` : ''}
                </p>
              </div>
              <a
                href={currentVideo.url}
                target="_blank"
                rel="noopener noreferrer"
                title="Open on YouTube"
                className="p-1 rounded-md text-[#77DDF7] hover:bg-white/10 shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            {mediaState.autoplayBlocked && (
              <button
                type="button"
                onClick={() => {
                  playerRef.current?.playVideo();
                  controlMedia('resume');
                }}
                className="w-full py-1.5 px-2.5 rounded-lg bg-[#77DDF7]/20 border border-[#77DDF7]/50 text-[#77DDF7] text-[11px] font-medium hover:bg-[#77DDF7]/30"
              >
                Browser paused autoplay — Tap here to Play
              </button>
            )}

            {playerError && <p className="text-[11px] text-rose-300">{playerError}</p>}

            {/* Transport Controls */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => controlMedia('previous')}
                  disabled={mediaState.queue.length <= 1}
                  aria-label="Previous track"
                  className="p-1.5 rounded-lg text-[#B4C0D9] hover:text-white disabled:opacity-35"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (mediaState.isPlaying) {
                      playerRef.current?.pauseVideo();
                      controlMedia('pause');
                    } else {
                      playerRef.current?.playVideo();
                      controlMedia('resume');
                    }
                  }}
                  aria-label={mediaState.isPlaying ? 'Pause' : 'Play'}
                  className="w-8 h-8 rounded-full bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] flex items-center justify-center"
                >
                  {mediaState.isPlaying ? (
                    <Pause className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => controlMedia('next')}
                  disabled={mediaState.queue.length <= 1}
                  aria-label="Next track"
                  className="p-1.5 rounded-lg text-[#B4C0D9] hover:text-white disabled:opacity-35"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => controlMedia(mediaState.repeat ? 'repeat_off' : 'repeat_on')}
                  aria-label="Toggle repeat"
                  title={mediaState.repeat ? 'Repeat On' : 'Repeat Off'}
                  className={`p-1.5 rounded-lg ${
                    mediaState.repeat ? 'text-[#77DDF7] bg-[#77DDF7]/15' : 'text-[#8E9BB2] hover:text-white'
                  }`}
                >
                  <Repeat className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-[#8E9BB2]" />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={mediaState.volume}
                  aria-label="Media volume"
                  onChange={(e) => controlMedia('set_volume', Number(e.target.value))}
                  className="w-16 accent-[#77DDF7]"
                />
              </div>
            </div>
          </div>

          {/* Queue List */}
          {showQueue && mediaState.queue.length > 1 && (
            <div className="max-h-36 overflow-y-auto border-t border-white/10 divide-y divide-white/5 bg-[#060914]">
              {mediaState.queue.map((item, idx) => (
                <button
                  key={item.videoId}
                  type="button"
                  onClick={() => playYouTubeTrack(item, mediaState.queue, mediaState.searchQuery)}
                  className={`w-full px-3 py-1.5 text-left text-[11px] flex items-center justify-between gap-2 hover:bg-white/5 ${
                    idx === mediaState.currentIndex ? 'text-[#77DDF7] font-medium' : 'text-[#B4C0D9]'
                  }`}
                >
                  <span className="truncate">{item.title}</span>
                  {item.duration && <span className="font-mono text-[10px] opacity-70">{item.duration}</span>}
                </button>
              ))}
            </div>
          )}
        </aside>
      )}
    </>
  );
};
