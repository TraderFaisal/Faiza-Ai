import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Gamepad2,
  Lock,
  LogOut,
  Play,
  RefreshCw,
  RotateCcw,
  Swords,
  Trophy,
  Unlock,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { resolveWsUrl } from '../../utils/nativeRuntime.ts';
import { NokiaPhoneConsole } from '../../components/Nokia/NokiaPhoneConsole.tsx';
import type { ClientMultiplayerSnapshot } from '../../features/nokiaGames/multiplayerCanvasRenderer.ts';
import { nokiaAudio } from '../../features/nokiaGames/nokiaAudio.ts';
import type { ArcadePlayerProfileData } from '../../types/faiza.ts';

interface MultiplayerTabProps {
  onProfileUpdated: (profile: ArcadePlayerProfileData) => void;
  onUnlockToast: (msg: string) => void;
}

type MultiplayerGameId = 'ping-pong' | 'pixel-soccer' | 'snake' | 'car-racing';

interface OnlinePlayer {
  userId: number;
  username: string;
  avatarUrl: string | null;
  level: number;
  inRoomCode: string | null;
}

interface RoomParticipant {
  userId: number;
  username: string;
  avatarUrl: string | null;
  level: number;
  ready: boolean;
  connected: boolean;
  rematchVoted: boolean;
}

interface RoomState {
  roomCode: string;
  gameId: MultiplayerGameId;
  isPrivate: boolean;
  status: 'WAITING' | 'COUNTDOWN' | 'PLAYING' | 'FINISHED';
  countdownSec: number;
  hostUserId: number;
  host: RoomParticipant | null;
  guest: RoomParticipant | null;
  createdAt: string;
}

interface MatchResultPayload {
  roomCode: string;
  gameId: MultiplayerGameId;
  yourSide: 'p1' | 'p2';
  winnerSide: 'p1' | 'p2' | 'draw';
  isDraw: boolean;
  p1Score: number;
  p2Score: number;
  reason: string;
  durationSec: number;
  rewards: {
    xpGained: number;
    coinsGained: number;
    newlyUnlockedAchievements: Array<{ title: string }>;
    completedDailyChallenges: Array<{ title: string }>;
    profile: ArcadePlayerProfileData;
  } | null;
}

const MP_GAMES: Array<{ id: MultiplayerGameId; label: string; desc: string }> = [
  { id: 'ping-pong', label: 'Pocket Ping Pong', desc: '1v1 classic paddle rally · first to 7' },
  { id: 'pixel-soccer', label: 'Pixel Soccer', desc: '90s arcade pitch duel · 5 goals or timer' },
  { id: 'snake', label: 'Snake Xenzia', desc: 'Competitive 2-snake grid battle' },
  { id: 'car-racing', label: 'Retro Car Racing', desc: 'Live highway dodge & nitro race' },
];

export const MultiplayerTab: React.FC<MultiplayerTabProps> = ({
  onProfileUpdated,
  onUnlockToast,
}) => {
  const { firebaseUser } = useFaiza();
  const uid = firebaseUser?.uid ?? null;

  const [wsStatus, setWsStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'unauthed'>(
    () => (firebaseUser ? 'connecting' : 'unauthed')
  );
  const [error, setError] = useState<string | null>(null);
  const [myUserId, setMyUserId] = useState<number>(0);
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayer[]>([]);
  const [openRooms, setOpenRooms] = useState<RoomState[]>([]);
  const [selectedGame, setSelectedGame] = useState<MultiplayerGameId>('ping-pong');
  const [isPrivateRoom, setIsPrivateRoom] = useState<boolean>(false);
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [activeRoom, setActiveRoom] = useState<RoomState | null>(null);
  const [yourSide, setYourSide] = useState<'p1' | 'p2'>('p1');
  const [liveSnapshot, setLiveSnapshot] = useState<ClientMultiplayerSnapshot | null>(null);
  const [matchResult, setMatchResult] = useState<MatchResultPayload | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [graceNotice, setGraceNotice] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const connectGenRef = useRef<number>(0);

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  const connectWs = useCallback(async () => {
    const gen = ++connectGenRef.current;
    if (!firebaseUser) {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setActiveRoom(null);
      setLiveSnapshot(null);
      setMatchResult(null);
      setGraceNotice(null);
      setOnlinePlayers([]);
      setOpenRooms([]);
      setWsStatus('unauthed');
      return;
    }

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    setWsStatus('connecting');
    setError(null);

    try {
      const token = await firebaseUser.getIdToken();
      if (gen !== connectGenRef.current) return;
      const url = resolveWsUrl(`/ws/arcade?token=${encodeURIComponent(token)}`);
      const socket = new WebSocket(url);
      wsRef.current = socket;

      socket.onopen = () => {
        if (wsRef.current !== socket) return;
        setWsStatus('connected');
        setError(null);
      };

      socket.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
          const type = msg.type;

          if (type === 'connected') {
            const u = msg.user as { userId?: number } | undefined;
            if (u?.userId) setMyUserId(u.userId);
            setOnlinePlayers((msg.onlinePlayers as OnlinePlayer[]) || []);
            setOpenRooms((msg.openRooms as RoomState[]) || []);
          } else if (type === 'lobby:update') {
            setOnlinePlayers((msg.onlinePlayers as OnlinePlayer[]) || []);
            setOpenRooms((msg.openRooms as RoomState[]) || []);
          } else if (type === 'room:joined') {
            const r = msg.room as RoomState;
            setActiveRoom(r);
            setYourSide((msg.yourSide as 'p1' | 'p2') || 'p1');
            setMatchResult(null);
            setLiveSnapshot(null);
            setGraceNotice(null);
          } else if (type === 'room:update') {
            const r = msg.room as RoomState;
            setActiveRoom(r);
            if (r.status === 'COUNTDOWN' || r.status === 'WAITING') {
              setMatchResult(null);
              if (r.status === 'COUNTDOWN') setLiveSnapshot(null);
            }
            if (r.host?.connected && r.guest?.connected) {
              setGraceNotice(null);
            }
          } else if (type === 'room:left') {
            setActiveRoom(null);
            setLiveSnapshot(null);
            setMatchResult(null);
            setGraceNotice(null);
          } else if (type === 'match:state') {
            setLiveSnapshot(msg.state as ClientMultiplayerSnapshot);
          } else if (type === 'player:disconnected') {
            const sec = Number(msg.graceSec) || 15;
            setGraceNotice(`Opponent disconnected — holding match for ${sec}s reconnect window...`);
          } else if (type === 'match:result') {
            const res = msg as unknown as MatchResultPayload;
            setMatchResult(res);
            nokiaAudio.unlock();
            if (!res.isDraw && res.winnerSide === res.yourSide) {
              nokiaAudio.playStartupJingle();
            } else {
              nokiaAudio.playMenuBlip();
            }
            if (res.rewards) {
              onProfileUpdated(res.rewards.profile);
              if (res.rewards.newlyUnlockedAchievements.length > 0) {
                onUnlockToast(
                  `Unlocked: ${res.rewards.newlyUnlockedAchievements.map((a) => a.title).join(', ')}!`
                );
              } else if (res.rewards.completedDailyChallenges.length > 0) {
                onUnlockToast(
                  `Daily Complete: ${res.rewards.completedDailyChallenges[0].title}!`
                );
              }
            }
          } else if (type === 'error' && typeof msg.error === 'string') {
            setError(msg.error);
          }
        } catch {
          // ignore malformed messages
        }
      };

      socket.onclose = () => {
        if (wsRef.current === socket) {
          wsRef.current = null;
          setWsStatus('disconnected');
        }
      };
    } catch {
      if (gen === connectGenRef.current) {
        setWsStatus('disconnected');
        setError('Failed to initialize multiplayer WebSocket.');
      }
    }
  }, [firebaseUser, onProfileUpdated, onUnlockToast, uid]);

  useEffect(() => {
    void connectWs();
    return () => {
      connectGenRef.current += 1;
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [connectWs]);

  const handleCopyCode = () => {
    if (!activeRoom) return;
    try {
      void navigator.clipboard.writeText(activeRoom.roomCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore clipboard error
    }
  };

  if (wsStatus === 'unauthed') {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-8 text-center space-y-2">
        <Swords className="w-8 h-8 mx-auto text-[#9BBC0F]" />
        <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#EAF0FA]">
          Sign In For Real-Time Multiplayer
        </h3>
        <p className="text-xs text-slate-500 dark:text-[#8E9BB2] max-w-md mx-auto">
          Multiplayer Arena connects real signed-in FAIZA players over live WebSockets with
          server-authoritative physics and global rankings.
        </p>
      </div>
    );
  }

  const isHost = activeRoom ? activeRoom.hostUserId === myUserId : false;
  const meParticipant = activeRoom
    ? yourSide === 'p1'
      ? activeRoom.host
      : activeRoom.guest
    : null;
  const opponentParticipant = activeRoom
    ? yourSide === 'p1'
      ? activeRoom.guest
      : activeRoom.host
    : null;

  return (
    <div className="space-y-5">
      {/* Live WebSocket Connection Header */}
      <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {wsStatus === 'connected' ? (
            <Wifi className="w-4 h-4 text-[#5A8A18] dark:text-[#9BBC0F]" />
          ) : (
            <WifiOff className="w-4 h-4 text-rose-400" />
          )}
          <div>
            <p className="text-xs font-semibold text-slate-900 dark:text-[#EAF0FA]">
              Multiplayer Arena ·{' '}
              {wsStatus === 'connected'
                ? 'Live Server Connected'
                : wsStatus === 'connecting'
                  ? 'Connecting...'
                  : 'Disconnected'}
            </p>
            <p className="text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2] tabular-nums">
              {onlinePlayers.length} online {onlinePlayers.length === 1 ? 'player' : 'players'} ·{' '}
              {openRooms.length} public {openRooms.length === 1 ? 'room' : 'rooms'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {wsStatus !== 'connected' ? (
            <button
              type="button"
              onClick={() => void connectWs()}
              className="min-h-[38px] px-3.5 rounded-lg bg-[#0F380F] text-[#9BBC0F] text-xs font-bold inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reconnect</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => sendWs({ type: 'lobby:refresh' })}
              className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-[#CBD5EA] inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh Lobby</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-400 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="font-mono underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Inside Active Room */}
      {activeRoom ? (
        <div className="space-y-4">
          {/* Room Header & Controls */}
          <div className="rounded-xl border border-[#8BC34A]/50 bg-white dark:bg-[#0B101D] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-white/10 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-base font-bold tracking-widest text-[#5A8A18] dark:text-[#9BBC0F]">
                    ROOM {activeRoom.roomCode}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="min-h-[30px] px-2.5 rounded-md border border-slate-200 dark:border-white/10 text-[11px] font-mono inline-flex items-center gap-1 text-slate-700 dark:text-[#CBD5EA]"
                  >
                    {copiedCode ? <Check className="w-3 h-3 text-[#9BBC0F]" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                  </button>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]">
                    {activeRoom.isPrivate ? 'Private' : 'Public'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-[#8E9BB2] mt-0.5">
                  Game: {MP_GAMES.find((g) => g.id === activeRoom.gameId)?.label || activeRoom.gameId}{' '}
                  · Status: {activeRoom.status}
                  {activeRoom.status === 'COUNTDOWN' ? ` (${activeRoom.countdownSec})` : ''}
                </p>
              </div>

              <button
                type="button"
                onClick={() => sendWs({ type: 'room:leave' })}
                className="min-h-[38px] px-3.5 rounded-lg border border-rose-500/35 text-rose-400 hover:bg-rose-500/10 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Leave Room</span>
              </button>
            </div>

            {graceNotice && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
                {graceNotice}
              </div>
            )}

            {/* Player 1 vs Player 2 Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101627] p-3 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-mono uppercase text-slate-500 dark:text-[#8E9BB2]">
                    Player 1 (Host){yourSide === 'p1' ? ' · You' : ''}
                  </p>
                  <p className="text-sm font-bold text-slate-900 dark:text-[#EAF0FA] mt-0.5">
                    {activeRoom.host?.username || '—'}
                  </p>
                </div>
                <span className="text-[11px] font-mono font-bold text-[#5A8A18] dark:text-[#9BBC0F]">
                  {activeRoom.host?.ready ? 'READY' : 'WAITING'}
                </span>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101627] p-3 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-mono uppercase text-slate-500 dark:text-[#8E9BB2]">
                    Player 2 (Challenger){yourSide === 'p2' ? ' · You' : ''}
                  </p>
                  <p className="text-sm font-bold text-slate-900 dark:text-[#EAF0FA] mt-0.5">
                    {activeRoom.guest ? activeRoom.guest.username : 'Waiting for opponent...'}
                  </p>
                </div>
                <span
                  className={`text-[11px] font-mono font-bold ${
                    activeRoom.guest?.ready
                      ? 'text-[#5A8A18] dark:text-[#9BBC0F]'
                      : 'text-slate-400 dark:text-[#6F768C]'
                  }`}
                >
                  {activeRoom.guest ? (activeRoom.guest.ready ? 'READY' : 'NOT READY') : 'OPEN SLOT'}
                </span>
              </div>
            </div>

            {/* Pre-Match Waiting Controls */}
            {activeRoom.status === 'WAITING' && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                {isHost && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500 dark:text-[#8E9BB2]">Switch Game:</span>
                    <select
                      value={activeRoom.gameId}
                      onChange={(e) =>
                        sendWs({ type: 'room:switch_game', gameId: e.target.value })
                      }
                      className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101627] text-xs font-medium text-slate-900 dark:text-[#EAF0FA]"
                    >
                      {MP_GAMES.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex items-center gap-2 ml-auto">
                  {!isHost && meParticipant && (
                    <button
                      type="button"
                      onClick={() => sendWs({ type: 'room:ready', ready: !meParticipant.ready })}
                      className={`min-h-[40px] px-4 rounded-lg text-xs font-bold ${
                        meParticipant.ready
                          ? 'bg-[#0F380F] text-[#9BBC0F]'
                          : 'border border-[#8BC34A] text-[#5A8A18] dark:text-[#9BBC0F]'
                      }`}
                    >
                      {meParticipant.ready ? 'Ready ✓ (Click to Cancel)' : 'Mark Ready'}
                    </button>
                  )}

                  {isHost && (
                    <button
                      type="button"
                      disabled={!activeRoom.guest || !activeRoom.guest.ready}
                      onClick={() => sendWs({ type: 'room:start' })}
                      className="min-h-[40px] px-5 rounded-lg bg-[#0F380F] text-[#9BBC0F] text-xs font-bold disabled:opacity-40 inline-flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Start Match</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Live Multiplayer Nokia 3310 Console Stage */}
          {(activeRoom.status === 'COUNTDOWN' || activeRoom.status === 'PLAYING') && (
            <NokiaPhoneConsole
              requestedGame={activeRoom.gameId}
              difficulty="normal"
              multiplayerAdapter={{
                status: activeRoom.status,
                countdownSec: activeRoom.countdownSec,
                yourSide,
                opponentName: opponentParticipant?.username || 'Opponent',
                snapshot: liveSnapshot,
                onInput: (action, pressed) =>
                  sendWs({ type: 'room:input', action, pressed }),
              }}
            />
          )}

          {/* Match Result Card & Rematch Voting */}
          {activeRoom.status === 'FINISHED' && matchResult && (
            <div className="rounded-xl border border-[#8BC34A]/60 bg-white dark:bg-[#0B101D] p-6 text-center space-y-4">
              <Trophy className="w-10 h-10 mx-auto text-[#9BBC0F]" />
              <div>
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-[#EAF0FA]">
                  {matchResult.isDraw
                    ? 'Match Draw!'
                    : matchResult.winnerSide === matchResult.yourSide
                      ? 'Victory! You Won!'
                      : 'Match Finished'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#8E9BB2] mt-1">
                  Final Score: P1 {matchResult.p1Score} — P2 {matchResult.p2Score} · {matchResult.reason}
                </p>
              </div>

              {matchResult.rewards && (
                <p className="font-mono text-xs font-bold text-[#5A8A18] dark:text-[#9BBC0F]">
                  +{matchResult.rewards.xpGained} XP · +{matchResult.rewards.coinsGained} FAIZA Coins earned
                </p>
              )}

              <div className="flex items-center justify-center gap-3 pt-1">
                {activeRoom.guest && (
                  <button
                    type="button"
                    disabled={Boolean(meParticipant?.rematchVoted)}
                    onClick={() => sendWs({ type: 'room:rematch' })}
                    className="min-h-[42px] px-5 rounded-lg bg-[#0F380F] text-[#9BBC0F] text-xs font-bold disabled:opacity-50 inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>
                      {meParticipant?.rematchVoted
                        ? 'Waiting for Rival Rematch Vote...'
                        : 'Vote Rematch'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => sendWs({ type: 'room:leave' })}
                  className="min-h-[42px] px-4 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-[#CBD5EA]"
                >
                  Back to Lobby
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Multiplayer Lobby Browser (No Active Room) */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Create / Matchmake / Join by Code */}
          <div className="lg:col-span-2 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-4 space-y-4">
              <div className="flex items-center gap-2">
                <Gamepad2 className="w-4 h-4 text-[#9BBC0F]" />
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#EAF0FA]">
                  1. Pick Multiplayer Arena Game
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {MP_GAMES.map((g) => {
                  const active = selectedGame === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setSelectedGame(g.id)}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        active
                          ? 'border-[#8BC34A] bg-[#9BBC0F]/10'
                          : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101627]'
                      }`}
                    >
                      <p className="text-xs font-bold text-slate-900 dark:text-[#EAF0FA]">{g.label}</p>
                      <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2] mt-0.5">{g.desc}</p>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => setIsPrivateRoom((p) => !p)}
                  className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-[#CBD5EA] inline-flex items-center gap-1.5"
                >
                  {isPrivateRoom ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  <span>{isPrivateRoom ? 'Private Room (Invite Code Only)' : 'Public Room'}</span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={wsStatus !== 'connected'}
                    onClick={() =>
                      sendWs({ type: 'room:create', gameId: selectedGame, isPrivate: isPrivateRoom })
                    }
                    className="min-h-[40px] px-4 rounded-lg border border-[#8BC34A]/60 text-xs font-bold text-[#5A8A18] dark:text-[#9BBC0F] disabled:opacity-40"
                  >
                    Create Room
                  </button>

                  <button
                    type="button"
                    disabled={wsStatus !== 'connected'}
                    onClick={() => sendWs({ type: 'room:matchmake', gameId: selectedGame })}
                    className="min-h-[40px] px-4 rounded-lg bg-[#0F380F] text-[#9BBC0F] text-xs font-bold disabled:opacity-40 inline-flex items-center gap-1.5"
                  >
                    <Swords className="w-3.5 h-3.5" />
                    <span>Quick Matchmake</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Join by Code & Open Rooms */}
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#EAF0FA]">
                  Open Public Rooms
                </h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!joinCodeInput.trim()) return;
                    sendWs({ type: 'room:join', roomCode: joinCodeInput.trim().toUpperCase() });
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    maxLength={8}
                    placeholder="ROOM CODE"
                    className="w-32 min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101627] font-mono text-xs uppercase text-slate-900 dark:text-[#EAF0FA]"
                  />
                  <button
                    type="submit"
                    disabled={wsStatus !== 'connected' || !joinCodeInput.trim()}
                    className="min-h-[38px] px-3.5 rounded-lg bg-[#0F380F] text-[#9BBC0F] text-xs font-bold disabled:opacity-40"
                  >
                    Join Code
                  </button>
                </form>
              </div>

              {openRooms.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-[#8E9BB2] py-4 text-center">
                  No open public rooms right now. Create a room or hit Quick Matchmake!
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-white/5">
                  {openRooms.map((r) => {
                    const isFull = Boolean(r.guest);
                    return (
                      <div key={r.roomCode} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-[#EAF0FA]">
                            {MP_GAMES.find((g) => g.id === r.gameId)?.label || r.gameId} ·{' '}
                            <span className="font-mono text-[#5A8A18] dark:text-[#9BBC0F]">
                              {r.roomCode}
                            </span>
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">
                            Host: {r.host?.username || 'Player'} · {isFull ? '2/2 Full' : '1/2 Open'}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={isFull || r.status !== 'WAITING'}
                          onClick={() => sendWs({ type: 'room:join', roomCode: r.roomCode })}
                          className="min-h-[34px] px-3.5 rounded-lg bg-[#0F380F] text-[#9BBC0F] text-xs font-bold disabled:opacity-40"
                        >
                          {isFull ? 'In Match' : 'Join'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Real Online Connected Players */}
          <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#9BBC0F]" />
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#EAF0FA]">
                  Online Players ({onlinePlayers.length})
                </h3>
              </div>
            </div>

            {onlinePlayers.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-[#8E9BB2] py-4 text-center">
                No other players online right now.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-white/5 max-h-80 overflow-y-auto">
                {onlinePlayers.map((p) => (
                  <div key={p.userId} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-2 h-2 rounded-full bg-[#9BBC0F] shrink-0" />
                      <span className="font-medium text-slate-900 dark:text-[#EAF0FA] truncate">
                        {p.username}
                        {p.userId === myUserId ? ' (You)' : ''}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2] shrink-0">
                      Lv.{p.level}
                      {p.inRoomCode ? ` · ${p.inRoomCode}` : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
