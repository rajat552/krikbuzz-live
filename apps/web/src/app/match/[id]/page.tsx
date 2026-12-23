'use client';

import type {
  BallFrame,
  LeaderboardItem,
  PredictionBucket,
  ScoreProjection,
  WsFrame,
} from '@krikbuzz/contracts';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Bell,
  BellOff,
  CheckCircle2,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  apiClient,
  ApiError,
  type ChatMessageDto,
  type CommentaryDto,
  type InningsSummaryDto,
  WS_BASE_URL,
} from '@/lib/api-client';
import { MatchAnalytics } from '@/components/match-analytics';
import { useAuth } from '@/lib/auth-context';

type ConnectionStatus = 'connecting' | 'live' | 'reconnecting' | 'stale';
type MobileTab = 'feed' | 'scorecard' | 'overs' | 'analytics' | 'predict' | 'chat' | 'ask';
type FeedView = 'balls' | 'scorecard' | 'overs' | 'analytics';
type BallFilter = 'all' | 'boundaries' | 'wickets' | 'extras';

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export default function MatchCentrePage() {
  const params = useParams<{ id: string }>();
  const matchId = params?.id || 'demo';
  const { token, user } = useAuth();

  // Realtime state
  const [connStatus, setConnStatus] = useState<ConnectionStatus>('connecting');
  const [balls, setBalls] = useState<BallFrame[]>([]);
  const [commentaries, setCommentaries] = useState<Record<number, CommentaryDto>>({});
  const [chatMessages, setChatMessages] = useState<ChatMessageDto[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardItem[]>([]);
  const [inningsSummary, setInningsSummary] = useState<InningsSummaryDto | null>(null);
  const [liveScore, setLiveScore] = useState<ScoreProjection | null>(null);
  const [liveCycle, setLiveCycle] = useState<number | null>(null);
  const [liveInnings, setLiveInnings] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<MobileTab>('feed');
  const [feedView, setFeedView] = useState<FeedView>('balls');
  const [ballFilter, setBallFilter] = useState<BallFilter>('all');
  const [selectedInnings, setSelectedInnings] = useState<number | null>(null);
  const [wicketToast, setWicketToast] = useState<string | null>(null);
  const [wicketAlertsEnabled, setWicketAlertsEnabled] = useState(false);
  const [cachedOfflineScore, setCachedOfflineScore] = useState<{
    name: string;
    score: ScoreProjection;
    savedAt: string;
  } | null>(null);

  // Sequence tracking refs for race-free reducer
  const lastSeqRef = useRef<number>(0);
  const ballMapRef = useRef<Map<number, BallFrame>>(new Map());
  const gapFetchingRef = useRef<boolean>(false);
  const wicketAlertsRef = useRef<boolean>(false);

  useEffect(() => {
    wicketAlertsRef.current = wicketAlertsEnabled;
  }, [wicketAlertsEnabled]);

  // Register PWA Service Worker & load cached offline scorecard
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    try {
      const raw = localStorage.getItem(`krikbuzz_offline_score_${matchId}`);
      if (raw) {
        setCachedOfflineScore(JSON.parse(raw));
      }
    } catch {
      // Ignore storage errors
    }
  }, [matchId]);

  // Sync mobile tab with URL hash (#predict, #chat, #ask)
  useEffect(() => {
    const syncHash = () => {
      const h = window.location.hash.replace('#', '');
      if (h === 'predict' || h === 'chat' || h === 'ask' || h === 'feed') {
        setActiveTab(h);
      }
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  // Initial queries
  const matchQuery = useQuery({
    queryKey: ['match', matchId],
    queryFn: () => apiClient.getMatch(matchId),
  });

  const predQuery = useQuery({
    queryKey: ['predictions', matchId, Boolean(token)],
    queryFn: () => apiClient.getPredictionState(matchId, token),
    refetchInterval: 5000,
  });

  const leaderboardQuery = useQuery({
    queryKey: ['leaderboard', matchId],
    queryFn: () => apiClient.getLeaderboard(matchId),
  });

  const chatQuery = useQuery({
    queryKey: ['chat', matchId],
    queryFn: () => apiClient.getChatHistory(matchId),
  });

  const commentaryQuery = useQuery({
    queryKey: ['commentaries', matchId],
    queryFn: () => apiClient.getCommentaries(matchId),
  });

  const summaryQuery = useQuery({
    queryKey: ['summary', matchId],
    queryFn: () => apiClient.getInningsSummary(matchId),
  });

  const playerStatsQuery = useQuery({
    queryKey: ['player-stats', matchId],
    queryFn: () => apiClient.getPlayerStats(matchId),
    refetchInterval: 5000,
  });

  const scorecardQuery = useQuery({
    queryKey: ['scorecard', matchId],
    queryFn: () => apiClient.getMatchScorecard(matchId),
    refetchInterval: 5000,
  });

  // Hydrate initial REST data
  useEffect(() => {
    if (matchQuery.data?.match) {
      const m = matchQuery.data.match;
      setLiveScore((prev) => prev ?? m.score);
      setLiveCycle((prev) => prev ?? m.currentCycle);
      setLiveInnings((prev) => prev ?? m.currentInnings);
      try {
        localStorage.setItem(
          `krikbuzz_offline_score_${matchId}`,
          JSON.stringify({ name: m.name, score: m.score, savedAt: new Date().toISOString() })
        );
      } catch {
        // Ignore
      }
    }
  }, [matchQuery.data, matchId]);

  useEffect(() => {
    if (leaderboardQuery.data?.leaderboard) {
      setLeaderboard(leaderboardQuery.data.leaderboard);
    }
  }, [leaderboardQuery.data]);

  useEffect(() => {
    if (chatQuery.data?.messages) {
      setChatMessages(chatQuery.data.messages);
    }
  }, [chatQuery.data]);

  useEffect(() => {
    if (commentaryQuery.data?.commentaries) {
      setCommentaries((prev) => {
        const next = { ...prev };
        for (const c of commentaryQuery.data.commentaries) {
          next[c.ballSeq] = c;
        }
        return next;
      });
    }
  }, [commentaryQuery.data]);

  useEffect(() => {
    if (summaryQuery.data?.summary) {
      setInningsSummary(summaryQuery.data.summary);
    }
  }, [summaryQuery.data]);

  const notifyWicket = useCallback((frame: BallFrame) => {
    if (!frame.isWicket) return;
    const msg = `WICKET! ${frame.dismissedBatter ?? frame.batter} (${frame.wicketType?.replace('_', ' ') ?? 'out'}) — ${frame.score.runs}/${frame.score.wickets}`;
    setWicketToast(msg);
    setTimeout(() => setWicketToast((prev) => (prev === msg ? null : prev)), 6000);

    if (
      wicketAlertsRef.current &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    ) {
      new Notification('Krikbuzz Live — Wicket!', { body: msg });
    }
  }, []);

  const applyOrderedBalls = useCallback(
    (incoming: BallFrame[], isLiveEvent = false) => {
      if (incoming.length === 0) return;
      let changed = false;
      for (const frame of incoming) {
        if (!ballMapRef.current.has(frame.seq)) {
          ballMapRef.current.set(frame.seq, frame);
          changed = true;
        }
      }
      if (!changed) return;

      while (ballMapRef.current.has(lastSeqRef.current + 1)) {
        lastSeqRef.current += 1;
        const latest = ballMapRef.current.get(lastSeqRef.current)!;
        setLiveScore(latest.score);
        setLiveCycle(latest.cycle);
        setLiveInnings(latest.innings);
        if (isLiveEvent && latest.isWicket) {
          notifyWicket(latest);
        }
        try {
          localStorage.setItem(
            `krikbuzz_offline_score_${matchId}`,
            JSON.stringify({
              name: matchQuery.data?.match?.name ?? 'Demo Match',
              score: latest.score,
              savedAt: new Date().toISOString(),
            })
          );
        } catch {
          // Ignore
        }
      }

      const sortedDesc = Array.from(ballMapRef.current.values())
        .sort((a, b) => b.seq - a.seq)
        .slice(0, 120);
      setBalls(sortedDesc);
    },
    [matchId, matchQuery.data?.match?.name, notifyWicket]
  );

  const fillGapFromRest = useCallback(
    async (sinceSeq: number) => {
      if (gapFetchingRef.current) return;
      gapFetchingRef.current = true;
      try {
        const res = await apiClient.getBalls(matchId, sinceSeq);
        applyOrderedBalls(res.balls, false);
      } catch {
        // Will retry on next reconnect or gap
      } finally {
        gapFetchingRef.current = false;
      }
    },
    [matchId, applyOrderedBalls]
  );

  const initialMatchLastSeq = matchQuery.data?.match?.lastSeq;

  // Hydrate latest balls & open Raw WebSocket after match snapshot resolves (prevents seq=1 flash & StrictMode WS warning)
  useEffect(() => {
    if (initialMatchLastSeq === undefined) return;

    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;
    let disposed = false;

    if (lastSeqRef.current === 0 && initialMatchLastSeq > 0) {
      lastSeqRef.current = Math.max(0, initialMatchLastSeq - 120);
    }

    apiClient
      .getBalls(matchId, lastSeqRef.current)
      .then((res) => {
        if (!disposed) {
          applyOrderedBalls(res.balls, false);
        }
      })
      .catch(() => {});

    const connect = () => {
      if (disposed) return;
      setConnStatus(attempt === 0 ? 'connecting' : 'reconnecting');

      const wsUrl = `${WS_BASE_URL}/ws?matchId=${encodeURIComponent(matchId)}&since=${lastSeqRef.current}`;
      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        if (disposed) {
          ws?.close();
          return;
        }
        attempt = 0;
        setConnStatus('live');
      };

      ws.onmessage = (event) => {
        try {
          const frame = JSON.parse(event.data) as WsFrame;
          if (frame.type === 'ball' && Number.isInteger(frame.seq)) {
            if (frame.seq <= lastSeqRef.current) return;
            if (frame.seq === lastSeqRef.current + 1) {
              applyOrderedBalls([frame], true);
            } else {
              ballMapRef.current.set(frame.seq, frame);
              void fillGapFromRest(lastSeqRef.current);
            }
          } else if (frame.type === 'commentary') {
            setCommentaries((prev) => ({
              ...prev,
              [frame.ballSeq]: {
                ballSeq: frame.ballSeq,
                text: frame.text,
                source: frame.source,
                createdAt: frame.createdAt,
              },
            }));
          } else if (frame.type === 'chat') {
            setChatMessages((prev) => {
              if (prev.some((m) => m.id === frame.messageId)) return prev;
              return [
                ...prev.slice(-99),
                {
                  id: frame.messageId,
                  matchId: frame.matchId,
                  userId: frame.userId,
                  name: frame.name,
                  text: frame.text,
                  createdAt: frame.createdAt,
                },
              ];
            });
          } else if (frame.type === 'leaderboard') {
            setLeaderboard(frame.items);
          } else if (frame.type === 'innings_summary') {
            setInningsSummary({
              cycle: frame.cycle,
              innings: frame.innings,
              battingTeam: frame.battingTeam,
              scoreText: frame.scoreText,
              highlights: [frame.highlights[0], frame.highlights[1], frame.highlights[2]],
              createdAt: frame.createdAt,
            });
          } else if (frame.type === 'match_state') {
            setLiveCycle(frame.cycle);
            setLiveInnings(frame.innings);
            setLiveScore(frame.score);
            void predQuery.refetch();
            void leaderboardQuery.refetch();
            void playerStatsQuery.refetch();
            void scorecardQuery.refetch();
          } else if (frame.type === 'prediction_locked') {
            void predQuery.refetch();
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        setConnStatus('stale');
        attempt += 1;
        const baseDelay = Math.min(1000 * Math.pow(1.6, attempt), 15000);
        const jitter = Math.random() * 500;
        reconnectTimer = setTimeout(connect, baseDelay + jitter);
      };

      ws.onerror = () => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.close();
        }
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.close();
        } else if (ws.readyState === WebSocket.CONNECTING) {
          ws.onopen = () => ws?.close();
        }
      }
    };
  }, [matchId, initialMatchLastSeq !== undefined, applyOrderedBalls, fillGapFromRest]);

  const handleToggleWicketAlerts = async () => {
    if (wicketAlertsEnabled) {
      setWicketAlertsEnabled(false);
      return;
    }
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      await Notification.requestPermission().catch(() => {});
    }
    setWicketAlertsEnabled(true);
  };

  // Prediction form state
  const [selectedOver, setSelectedOver] = useState<number | null>(null);
  const [predFeedback, setPredFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [predSubmitting, setPredSubmitting] = useState(false);

  const openWindows = useMemo(
    () =>
      (predQuery.data?.windows ?? [])
        .filter((w) => w.status === 'open')
        .sort((a, b) => a.over - b.over),
    [predQuery.data]
  );

  useEffect(() => {
    if (
      openWindows.length > 0 &&
      (!selectedOver || !openWindows.some((w) => w.over === selectedOver))
    ) {
      setSelectedOver(openWindows[0].over);
    }
  }, [openWindows, selectedOver]);

  const handlePredict = async (bucket: PredictionBucket) => {
    if (!token || !selectedOver || !liveInnings) return;
    setPredFeedback(null);
    setPredSubmitting(true);
    try {
      await apiClient.submitPrediction(
        matchId,
        { innings: liveInnings, over: selectedOver, bucket },
        token
      );
      setPredFeedback({
        type: 'success',
        text: `Prediction "${bucket}" locked in for Over ${selectedOver}.`,
      });
      await predQuery.refetch();
    } catch (err) {
      setPredFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Failed to submit prediction.',
      });
    } finally {
      setPredSubmitting(false);
    }
  };

  // Chat form state
  const [chatText, setChatText] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatSending, setChatSending] = useState(false);

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatError(null);
    setChatSending(true);
    try {
      const res = await apiClient.sendChat(matchId, { text: trimmed }, token);
      setChatText('');
      setChatMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev.slice(-99), res.message]
      );
    } catch (err) {
      setChatError(err instanceof ApiError ? err.message : 'Unable to send message.');
    } finally {
      setChatSending(false);
    }
  };

  // Ask the Match + Voice Ask + Read Aloud state
  const [askInput, setAskInput] = useState('');
  const [askAnswer, setAskAnswer] = useState<string | null>(null);
  const [askError, setAskError] = useState<string | null>(null);
  const [askLoading, setAskLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const manualStopRef = useRef<boolean>(false);
  const voiceTranscriptRef = useRef<string>('');

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const submitAskQuestion = async (question: string) => {
    if (!token) return;
    const q = question.trim();
    if (!q) return;
    setAskError(null);
    setAskLoading(true);
    try {
      const res = await apiClient.askMatch(matchId, { question: q }, token);
      setAskAnswer(res.answer);
    } catch (err) {
      setAskError(err instanceof ApiError ? err.message : 'Unable to ask question.');
    } finally {
      setAskLoading(false);
    }
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitAskQuestion(askInput);
  };

  const handleVoiceAsk = () => {
    if (listening && recognitionRef.current) {
      manualStopRef.current = true;
      recognitionRef.current.abort();
      recognitionRef.current = null;
      setListening(false);
      const captured = voiceTranscriptRef.current.trim();
      if (captured) {
        void submitAskQuestion(captured);
      }
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setAskError('Voice recognition is not supported in this browser. Please type your question.');
      return;
    }

    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    manualStopRef.current = false;
    voiceTranscriptRef.current = '';

    rec.onresult = (event) => {
      let combined = '';
      for (let i = 0; i < event.results.length; i++) {
        combined += event.results[i]?.[0]?.transcript ?? '';
      }
      const trimmed = combined.trim();
      if (trimmed) {
        voiceTranscriptRef.current = trimmed;
        setAskInput(trimmed);
      }
    };
    rec.onerror = (event) => {
      setListening(false);
      if (manualStopRef.current || event?.error === 'aborted') {
        return;
      }
      setAskError('Could not capture voice input. Please try typing your question.');
    };
    rec.onend = () => {
      setListening(false);
      if (!manualStopRef.current && voiceTranscriptRef.current.trim()) {
        void submitAskQuestion(voiceTranscriptRef.current);
      }
    };

    recognitionRef.current = rec;
    setAskError(null);
    setListening(true);
    rec.start();
  };

  const handleSpeakAnswer = () => {
    if (!askAnswer || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking || window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(askAnswer);
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  if (matchQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-36 animate-pulse rounded-md border border-[var(--color-border)] bg-white" />
        <div className="h-96 animate-pulse rounded-md border border-[var(--color-border)] bg-white" />
      </div>
    );
  }

  if (matchQuery.isError || !matchQuery.data?.match) {
    const isNotFound =
      matchQuery.error instanceof ApiError && matchQuery.error.status === 404;

    if (isNotFound) {
      return (
        <div className="mx-auto max-w-lg py-10">
          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-7 text-center shadow-xs">
            <img
              src="/krikbuzz-mascot.svg"
              alt=""
              width={72}
              height={72}
              className="mx-auto mb-3 h-18 w-18"
            />
            <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--color-primary)]">
              404 · Match Not Found
            </p>
            <h1 className="mt-1 text-2xl font-extrabold text-[var(--color-text-primary)]">
              No match with ID &ldquo;{matchId}&rdquo;
            </h1>
            <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
              This match does not exist or is no longer available. Open the live demo match or return home.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link
                href="/match/demo"
                className="rounded-md bg-[var(--color-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--color-primary-hover)]"
              >
                Open Demo Match
              </Link>
              <Link
                href="/"
                className="rounded-md border border-[var(--color-border-strong)] bg-[var(--color-surface-elevated)] px-4 py-2 text-xs font-bold text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)]"
              >
                Back to Home
              </Link>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {cachedOfflineScore && (
          <div className="rounded-md border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] p-5 text-[var(--color-text-primary)]">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--color-warning)]">
              OFFLINE / STALE CACHED SCORECARD · Saved {new Date(cachedOfflineScore.savedAt).toLocaleTimeString()}
            </div>
            <h1 className="mt-1 text-xl font-extrabold">{cachedOfflineScore.name}</h1>
            <div className="mt-2 text-3xl font-extrabold tabular-nums">
              {cachedOfflineScore.score.runs}/{cachedOfflineScore.score.wickets} ({cachedOfflineScore.score.overs} ov)
            </div>
          </div>
        )}

        <div role="alert" className="rounded-md border border-red-300 bg-red-50 p-6 text-red-900">
          <h2 className="text-lg font-bold">Match unavailable</h2>
          <p className="mt-1 text-sm text-red-700">
            {matchQuery.error instanceof Error ? matchQuery.error.message : 'Match not found.'}
          </p>
          <button
            type="button"
            onClick={() => matchQuery.refetch()}
            className="mt-4 inline-flex items-center gap-1.5 rounded bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </button>
        </div>
      </div>
    );
  }

  const match = matchQuery.data.match;
  const score = liveScore ?? match.score;
  const cycle = liveCycle ?? match.currentCycle;
  const innings = liveInnings ?? match.currentInnings;

  const latestBall = balls[0];
  const currentOverNo = latestBall ? latestBall.over : 1;
  const currentOverBalls = balls
    .filter((b) => b.cycle === cycle && b.innings === innings && b.over === currentOverNo)
    .slice()
    .reverse();

  return (
    <div className="space-y-4">
      {/* Live Wicket Toast */}
      {wicketToast && (
        <div
          role="status"
          className="flex items-center justify-between rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm font-bold text-[var(--color-danger)] shadow-xs"
        >
          <span>{wicketToast}</span>
          <button
            type="button"
            onClick={() => setWicketToast(null)}
            className="text-xs underline hover:text-red-900"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Cricbuzz-style Match Header & Scoreboard Card */}
      <section
        aria-label="Live Scoreboard"
        className="overflow-hidden rounded-md border border-[var(--color-border)] bg-white shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-5 py-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider">
              <span className="rounded bg-[var(--color-danger)] px-2 py-0.5 text-[10px] text-white">
                LIVE
              </span>
              <span className="text-[var(--color-primary)]">
                Cycle {cycle} · Innings {innings}
              </span>
              {score.targetRuns && (
                <span className="text-[var(--color-warning)]">· Target {score.targetRuns}</span>
              )}
            </div>
            <h1 className="mt-1 text-lg font-extrabold text-[var(--color-text-primary)] sm:text-xl">
              {match.name}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleWicketAlerts}
              aria-pressed={wicketAlertsEnabled}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                wicketAlertsEnabled
                  ? 'border-amber-400 bg-amber-50 text-amber-800'
                  : 'border-[var(--color-border)] bg-white text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              {wicketAlertsEnabled ? (
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{wicketAlertsEnabled ? 'Wicket Alerts On' : 'Wicket Alerts'}</span>
            </button>

            <div
              aria-live="polite"
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                connStatus === 'live'
                  ? 'border-[#dfb8ba] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                  : connStatus === 'reconnecting' || connStatus === 'connecting'
                    ? 'border-amber-300 bg-amber-50 text-amber-800'
                    : 'border-red-300 bg-red-50 text-[var(--color-danger)]'
              }`}
            >
              {connStatus === 'live' ? (
                <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {connStatus === 'live'
                  ? 'LIVE'
                  : connStatus === 'reconnecting'
                    ? 'RECONNECTING'
                    : connStatus === 'connecting'
                      ? 'CONNECTING'
                      : 'STALE / OFFLINE'}
              </span>
              <span className="tabular-nums opacity-80">#{lastSeqRef.current}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-6 p-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--color-text-secondary)]">
              <span
                className="inline-flex h-5 w-7 items-center justify-center rounded text-[10px] font-extrabold text-white"
                style={{ backgroundColor: match.battingTeam?.color || '#0284c7' }}
              >
                {match.battingTeam?.shortName ?? 'BAT'}
              </span>
              <span>{match.battingTeam?.name ?? 'Batting Team'}</span>
              {match.bowlingTeam && (
                <span className="font-normal text-[var(--color-text-muted)]">
                  vs {match.bowlingTeam.shortName}
                </span>
              )}
            </div>
            <div className="mt-1.5 flex items-baseline gap-3">
              <span className="text-4xl font-extrabold tabular-nums text-[var(--color-text-primary)] sm:text-5xl">
                {score.runs}/{score.wickets}
              </span>
              <span className="text-lg font-semibold tabular-nums text-[var(--color-text-secondary)]">
                ({score.overs} ov)
              </span>
            </div>
            {latestBall && (() => {
              const batList = playerStatsQuery.data?.currentCycle.batting ?? [];
              const bowlList = playerStatsQuery.data?.currentCycle.bowling ?? [];
              const strikerStat = batList.find((p) => p.name === latestBall.batter);
              const nonStrikerStat = batList.find((p) => p.name === latestBall.nonStriker);
              const bowlerStat = bowlList.find((p) => p.name === latestBall.bowler);
              return (
                <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--color-text-secondary)]">
                  <span>
                    Striker:{' '}
                    <strong className="text-[var(--color-text-primary)]">
                      {latestBall.batter}*
                    </strong>
                    {strikerStat && (
                      <span className="ml-1 tabular-nums text-[var(--color-text-muted)]">
                        {strikerStat.runs} ({strikerStat.balls})
                      </span>
                    )}
                  </span>
                  <span>
                    Non-striker:{' '}
                    <strong className="text-[var(--color-text-primary)]">
                      {latestBall.nonStriker}
                    </strong>
                    {nonStrikerStat && (
                      <span className="ml-1 tabular-nums text-[var(--color-text-muted)]">
                        {nonStrikerStat.runs} ({nonStrikerStat.balls})
                      </span>
                    )}
                  </span>
                  <span>
                    Bowler:{' '}
                    <strong className="text-[var(--color-text-primary)]">
                      {latestBall.bowler}
                    </strong>
                    {bowlerStat && (
                      <span className="ml-1 tabular-nums text-[var(--color-text-muted)]">
                        {bowlerStat.wickets}/{bowlerStat.runsConceded} ({bowlerStat.overs})
                      </span>
                    )}
                  </span>
                </div>
              );
            })()}
          </div>

          <div className="flex flex-col items-start sm:items-end gap-2">
            <div className="text-xs font-semibold text-[var(--color-text-secondary)]">
              CRR:{' '}
              <span className="font-extrabold tabular-nums text-[var(--color-text-primary)]">
                {score.runRate.toFixed(2)}
              </span>
            </div>
            {/* Over Progress */}
            <div className="flex flex-wrap items-center gap-1.5" aria-label={`Over ${currentOverNo} progress`}>
              <span className="mr-1 text-xs font-medium text-[var(--color-text-muted)]">
                Over {currentOverNo}:
              </span>
              {currentOverBalls.length === 0 ? (
                <span className="text-xs text-[var(--color-text-muted)]">Waiting for first ball</span>
              ) : (
                currentOverBalls.map((b) => (
                  <span
                    key={b.seq}
                    title={`Seq #${b.seq}`}
                    className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-xs font-bold tabular-nums ${
                      b.isWicket
                        ? 'bg-[var(--color-danger)] text-white'
                        : b.batterRuns === 6
                          ? 'bg-[var(--color-primary)] text-white'
                          : b.batterRuns === 4
                            ? 'bg-[var(--color-info)] text-white'
                            : !b.isLegal
                              ? 'border border-amber-400 bg-amber-50 text-amber-800'
                              : 'border border-[var(--color-border)] bg-[var(--color-surface-elevated)] text-[var(--color-text-primary)]'
                    }`}
                  >
                    {b.isWicket
                      ? 'W'
                      : b.wideRuns > 0
                        ? `${b.totalRuns}wd`
                        : b.noballRuns > 0
                          ? `${b.totalRuns}nb`
                          : b.totalRuns}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Deterministic Match Pulse & Chase Equation Strip */}
        {(() => {
          const inningsBalls = balls.filter(
            (b) => b.cycle === cycle && b.innings === innings
          );
          const recentSixLegal: typeof inningsBalls = [];
          for (const b of inningsBalls) {
            if (b.isLegal) recentSixLegal.push(b);
            if (recentSixLegal.length >= 6) break;
          }
          const last6Runs = recentSixLegal.reduce((sum, b) => sum + b.totalRuns, 0);
          const last6Wickets = recentSixLegal.filter((b) => b.isWicket).length;
          const foursCount = inningsBalls.filter((b) => b.batterRuns === 4).length;
          const sixesCount = inningsBalls.filter((b) => b.batterRuns === 6).length;
          const totalBallsInFormat = (match.formatOvers || 20) * 6;
          const ballsRem = Math.max(0, totalBallsInFormat - score.legalBalls);
          const runsNeeded =
            innings === 2 && score.targetRuns
              ? Math.max(0, score.targetRuns - score.runs)
              : null;
          const rrr =
            runsNeeded !== null && ballsRem > 0
              ? ((runsNeeded / ballsRem) * 6).toFixed(2)
              : null;

          return (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-5 py-2 text-xs text-[var(--color-text-secondary)]">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="font-bold uppercase tracking-wider text-[10px] text-[var(--color-primary)]">
                  Match Pulse
                </span>
                <span className="tabular-nums">
                  Last 6 legal balls:{' '}
                  <strong className="text-[var(--color-text-primary)]">
                    {recentSixLegal.length > 0 ? `${last6Runs} runs, ${last6Wickets} wkt` : 'Not enough data'}
                  </strong>
                </span>
                <span className="tabular-nums">
                  Boundaries:{' '}
                  <strong className="text-[var(--color-text-primary)]">
                    {foursCount}×4, {sixesCount}×6
                  </strong>
                </span>
              </div>
              {runsNeeded !== null && (
                <div className="font-semibold tabular-nums text-[var(--color-secondary)]">
                  Need <strong>{runsNeeded}</strong> off <strong>{ballsRem}</strong> balls
                  {rrr ? ` · RRR ${rrr}` : ''}
                </div>
              )}
            </div>
          );
        })()}
      </section>

      {/* G2: 3-Highlight Innings Summary */}
      {inningsSummary && (
        <section
          aria-label="Innings Summary Highlights"
          className="rounded-md border border-[#e8c6c8] bg-[var(--color-primary-soft)] p-4 sm:p-5"
        >
          <h2 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[var(--color-primary)]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>
              Innings Summary · Cycle {inningsSummary.cycle} Inn {inningsSummary.innings} (
              {inningsSummary.battingTeam} {inningsSummary.scoreText})
            </span>
          </h2>
          <ul className="mt-2.5 grid gap-2 sm:grid-cols-3">
            {inningsSummary.highlights.map((h, i) => (
              <li
                key={i}
                className="rounded border border-[#e8c6c8] bg-white px-3 py-2 text-xs text-[var(--color-text-primary)]"
              >
                {h}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Mobile Tab Bar */}
      <div className="flex gap-1 overflow-x-auto rounded-md border border-[var(--color-border)] bg-white p-1 lg:hidden shadow-xs">
        {(
          [
            { id: 'feed', label: 'Ball Feed', icon: Activity },
            { id: 'scorecard', label: 'Scorecard', icon: Trophy },
            { id: 'overs', label: 'Overs', icon: Wifi },
            { id: 'analytics', label: 'Analytics', icon: Sparkles },
            { id: 'predict', label: 'Predict', icon: Trophy },
            { id: 'chat', label: 'Chat', icon: MessageSquare },
            { id: 'ask', label: 'Ask AI', icon: Sparkles },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                if (tab.id === 'scorecard') setFeedView('scorecard');
                if (tab.id === 'overs') setFeedView('overs');
                if (tab.id === 'analytics') setFeedView('analytics');
                if (tab.id === 'feed') setFeedView('balls');
              }}
              className={`flex flex-1 shrink-0 items-center justify-center gap-1.5 rounded px-2.5 py-2 text-xs font-bold transition ${
                active
                  ? 'bg-[var(--color-primary)] text-white'
                  : 'text-[var(--color-text-secondary)] hover:bg-gray-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left: Ball-by-ball Feed, Live Scorecard, Overs & Analytics */}
        <section
          id="feed"
          aria-label="Ball-by-ball feed, scorecard, overs, and analytics"
          className={`min-w-0 lg:col-span-7 space-y-4 ${activeTab === 'feed' || activeTab === 'scorecard' || activeTab === 'overs' || activeTab === 'analytics' ? 'block' : 'hidden lg:block'}`}
        >
          <div className="rounded-md border border-[var(--color-border)] bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFeedView('balls')}
                  className={`rounded px-2.5 py-1 text-xs font-extrabold uppercase tracking-wider transition ${
                    feedView === 'balls'
                      ? 'bg-[var(--color-primary)] text-white'
                      : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-elevated)]'
                  }`}
                >
                  Ball-by-Ball
                </button>
                <button
                  type="button"
                  onClick={() => setFeedView('scorecard')}
                  className={`rounded px-2.5 py-1 text-xs font-extrabold uppercase tracking-wider transition ${
                    feedView === 'scorecard'
                      ? 'bg-[var(--color-primary)] text-white'
                      : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-elevated)]'
                  }`}
                >
                  Live Scorecard
                </button>
                <button
                  type="button"
                  onClick={() => setFeedView('overs')}
                  className={`rounded px-2.5 py-1 text-xs font-extrabold uppercase tracking-wider transition ${
                    feedView === 'overs'
                      ? 'bg-[var(--color-primary)] text-white'
                      : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-elevated)]'
                  }`}
                >
                  Overs
                </button>
                <button
                  type="button"
                  onClick={() => setFeedView('analytics')}
                  className={`rounded px-2.5 py-1 text-xs font-extrabold uppercase tracking-wider transition ${
                    feedView === 'analytics'
                      ? 'bg-[var(--color-primary)] text-white'
                      : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-elevated)]'
                  }`}
                >
                  Analytics
                </button>
              </div>
              <span className="text-xs tabular-nums text-[var(--color-text-muted)]">
                {feedView === 'balls'
                  ? `${balls.length} deliveries loaded`
                  : `Cycle ${cycle} · Grounded DB stats`}
              </span>
            </div>

            {feedView === 'scorecard' || feedView === 'overs' || feedView === 'analytics' ? (() => {
              const inningsList = scorecardQuery.data?.innings ?? [];
              const targetInningsNo = selectedInnings ?? innings;
              const activeInn =
                inningsList.find((i) => i.inningsNo === targetInningsNo) ?? inningsList[0];

              if (!activeInn) {
                return (
                  <div className="py-10 text-center text-xs text-[var(--color-text-muted)]">
                    Loading Cycle {cycle} innings data...
                  </div>
                );
              }

              return (
                <div className="mt-4 space-y-5">
                  {/* Innings Selector */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Innings selector">
                      {inningsList.map((inn) => (
                        <button
                          key={inn.inningsNo}
                          type="button"
                          onClick={() => setSelectedInnings(inn.inningsNo)}
                          className={`rounded border px-3 py-1 text-xs font-bold transition ${
                            activeInn.inningsNo === inn.inningsNo
                              ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                              : 'border-[var(--color-border)] bg-[var(--color-surface-elevated)] text-[var(--color-text-secondary)]'
                          }`}
                        >
                          {inn.battingTeam.shortName} Inn {inn.inningsNo} ({inn.score.runs}/{inn.score.wickets})
                        </button>
                      ))}
                    </div>
                    <span className="text-xs font-semibold tabular-nums text-[var(--color-text-secondary)]">
                      {activeInn.score.overs} ov · CRR {activeInn.score.runRate.toFixed(2)}
                    </span>
                  </div>

                  {feedView === 'analytics' ? (
                    <MatchAnalytics inningsList={inningsList} activeInnings={activeInn} />
                  ) : feedView === 'overs' ? (
                    <div className="space-y-2.5 max-h-[650px] overflow-y-auto pr-1">
                      {activeInn.overSummaries.length === 0 ? (
                        <p className="py-8 text-center text-xs text-[var(--color-text-muted)]">
                          No overs bowled in Innings {activeInn.inningsNo} yet.
                        </p>
                      ) : (
                        activeInn.overSummaries.map((ov) => (
                          <div
                            key={ov.overNo}
                            className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="font-extrabold text-[var(--color-primary)]">
                                Over {ov.overNo} · <span className="text-[var(--color-text-primary)]">{ov.bowlerName}</span>
                              </span>
                              <span className="tabular-nums font-bold text-[var(--color-text-primary)]">
                                {ov.runs} runs{ov.wickets > 0 ? ` · ${ov.wickets} wkt` : ''} · Score {ov.cumulativeScore}
                              </span>
                            </div>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {ov.balls.map((b) => (
                                <span
                                  key={b.seq}
                                  className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums ${
                                    b.isWicket
                                      ? 'bg-[var(--color-danger)] text-white'
                                      : b.batterRuns === 6
                                        ? 'bg-[var(--color-primary)] text-white'
                                        : b.batterRuns === 4
                                          ? 'bg-[var(--color-info)] text-white'
                                          : !b.isLegal
                                            ? 'border border-amber-400 bg-amber-50 text-amber-800'
                                            : 'border border-[var(--color-border)] bg-white text-[var(--color-text-primary)]'
                                  }`}
                                >
                                  {b.label}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  ) : (
                    <>
                      {/* Batting Table with Dismissal Status */}
                      <div>
                        <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[var(--color-primary)]">
                          Batting · {activeInn.battingTeam.name} (Innings {activeInn.inningsNo})
                        </h3>
                        <div className="overflow-x-auto rounded border border-[var(--color-border)]">
                          <table className="w-full min-w-[480px] text-left text-xs">
                            <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)] font-bold uppercase text-[var(--color-text-secondary)]">
                              <tr>
                                <th className="px-3 py-2">Batter</th>
                                <th className="px-3 py-2 text-right">R</th>
                                <th className="px-3 py-2 text-right">B</th>
                                <th className="px-3 py-2 text-right">4s</th>
                                <th className="px-3 py-2 text-right">6s</th>
                                <th className="px-3 py-2 text-right">SR</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--color-border)]">
                              {activeInn.batting.length === 0 ? (
                                <tr>
                                  <td colSpan={6} className="px-3 py-6 text-center text-[var(--color-text-muted)]">
                                    No batting deliveries in Innings {activeInn.inningsNo} yet.
                                  </td>
                                </tr>
                              ) : (
                                activeInn.batting.map((b) => (
                                  <tr key={b.name} className="hover:bg-[var(--color-surface-elevated)]">
                                    <td className="px-3 py-2">
                                      <div className="font-semibold text-[var(--color-text-primary)]">
                                        {b.name}
                                        {activeInn.inningsNo === innings && latestBall?.batter === b.name && (
                                          <span className="ml-1 text-[var(--color-primary)]">*</span>
                                        )}
                                      </div>
                                      <div className="text-[11px] text-[var(--color-text-muted)]">
                                        {b.dismissalText}
                                      </div>
                                    </td>
                                    <td className="px-3 py-2 text-right font-extrabold tabular-nums text-[var(--color-primary)]">
                                      {b.runs}
                                    </td>
                                    <td className="px-3 py-2 text-right tabular-nums text-[var(--color-text-secondary)]">
                                      {b.balls}
                                    </td>
                                    <td className="px-3 py-2 text-right tabular-nums text-[var(--color-text-secondary)]">
                                      {b.fours}
                                    </td>
                                    <td className="px-3 py-2 text-right tabular-nums text-[var(--color-text-secondary)]">
                                      {b.sixes}
                                    </td>
                                    <td className="px-3 py-2 text-right font-semibold tabular-nums text-[var(--color-text-primary)]">
                                      {b.strikeRate.toFixed(1)}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded bg-[var(--color-surface-elevated)] px-3 py-2 text-xs text-[var(--color-text-secondary)]">
                          <span className="font-semibold">Extras</span>
                          <span className="tabular-nums">
                            <strong className="text-[var(--color-text-primary)]">{activeInn.extrasBreakdown.total}</strong>{' '}
                            (w {activeInn.extrasBreakdown.wides}, nb {activeInn.extrasBreakdown.noballs}, b {activeInn.extrasBreakdown.byes}, lb {activeInn.extrasBreakdown.legByes})
                          </span>
                        </div>
                      </div>

                      {/* Fall of Wickets */}
                      {activeInn.fallOfWickets.length > 0 && (
                        <div>
                          <h3 className="mb-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--color-text-secondary)]">
                            Fall of Wickets
                          </h3>
                          <p className="rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-2 text-xs leading-relaxed text-[var(--color-text-secondary)] tabular-nums">
                            {activeInn.fallOfWickets
                              .map((f) => `${f.wicketNo}-${f.scoreRuns} (${f.batterName}, ${f.overs} ov)`)
                              .join(' · ')}
                          </p>
                        </div>
                      )}

                      {/* Partnerships */}
                      {activeInn.partnerships && activeInn.partnerships.length > 0 && (
                        <div>
                          <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[var(--color-text-secondary)]">
                            Partnerships
                          </h3>
                          <div className="space-y-2">
                            {activeInn.partnerships.map((p) => {
                              const totalContrib = p.batter1Runs + p.batter2Runs;
                              const b1Pct =
                                totalContrib === 0
                                  ? 50
                                  : Math.round((p.batter1Runs / totalContrib) * 100);
                              return (
                                <div
                                  key={p.wicketNo}
                                  className="rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-2 text-xs"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-[var(--color-text-primary)]">
                                      {p.batter1Name}{' '}
                                      <span className="tabular-nums text-[var(--color-text-secondary)]">
                                        {p.batter1Runs} ({p.batter1Balls})
                                      </span>
                                    </span>
                                    <span className="rounded bg-white px-2 py-0.5 font-extrabold tabular-nums text-[var(--color-primary)] border border-[var(--color-border)]">
                                      {p.runs} ({p.balls})
                                      {p.isUnbroken ? '*' : ''}
                                    </span>
                                    <span className="font-semibold text-[var(--color-text-primary)] text-right">
                                      {p.batter2Name}{' '}
                                      <span className="tabular-nums text-[var(--color-text-secondary)]">
                                        {p.batter2Runs} ({p.batter2Balls})
                                      </span>
                                    </span>
                                  </div>
                                  <div className="mt-1.5 flex h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
                                    <div
                                      className="bg-[var(--color-primary)]"
                                      style={{ width: `${b1Pct}%` }}
                                    />
                                    <div
                                      className="bg-[var(--color-secondary)]"
                                      style={{ width: `${100 - b1Pct}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Bowling Table */}
                      <div>
                        <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[var(--color-secondary)]">
                          Bowling · {activeInn.bowlingTeam.name}
                        </h3>
                        <div className="overflow-x-auto rounded border border-[var(--color-border)]">
                          <table className="w-full min-w-[440px] text-left text-xs">
                            <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)] font-bold uppercase text-[var(--color-text-secondary)]">
                              <tr>
                                <th className="px-3 py-2">Bowler</th>
                                <th className="px-3 py-2 text-right">O</th>
                                <th className="px-3 py-2 text-right">R</th>
                                <th className="px-3 py-2 text-right">W</th>
                                <th className="px-3 py-2 text-right">Econ</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--color-border)]">
                              {activeInn.bowling.length === 0 ? (
                                <tr>
                                  <td colSpan={5} className="px-3 py-6 text-center text-[var(--color-text-muted)]">
                                    No bowling spells in Innings {activeInn.inningsNo} yet.
                                  </td>
                                </tr>
                              ) : (
                                activeInn.bowling.map((bw) => (
                                  <tr key={bw.name} className="hover:bg-[var(--color-surface-elevated)]">
                                    <td className="px-3 py-2 font-semibold text-[var(--color-text-primary)]">
                                      {bw.name}
                                    </td>
                                    <td className="px-3 py-2 text-right tabular-nums text-[var(--color-text-secondary)]">
                                      {bw.overs}
                                    </td>
                                    <td className="px-3 py-2 text-right tabular-nums text-[var(--color-text-secondary)]">
                                      {bw.runsConceded}
                                    </td>
                                    <td className="px-3 py-2 text-right font-extrabold tabular-nums text-[var(--color-secondary)]">
                                      {bw.wickets}
                                    </td>
                                    <td className="px-3 py-2 text-right font-semibold tabular-nums text-[var(--color-text-primary)]">
                                      {bw.economy.toFixed(2)}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              );
            })() : balls.length === 0 ? (
              <div className="py-12 text-center text-sm text-[var(--color-text-muted)]">
                Waiting for the next delivery from the live simulator...
              </div>
            ) : (() => {
              const filteredBalls = balls.filter((b) => {
                if (ballFilter === 'boundaries') return b.batterRuns === 4 || b.batterRuns === 6;
                if (ballFilter === 'wickets') return b.isWicket;
                if (ballFilter === 'extras') return !b.isLegal || b.byeRuns > 0 || b.legbyeRuns > 0;
                return true;
              });

              return (
                <>
                  <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Ball feed filters">
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'boundaries', label: '4s & 6s' },
                        { id: 'wickets', label: 'Wickets' },
                        { id: 'extras', label: 'Extras' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setBallFilter(f.id)}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold transition ${
                          ballFilter === f.id
                            ? 'bg-[var(--color-secondary)] text-white'
                            : 'border border-[var(--color-border)] bg-[var(--color-surface-elevated)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  {filteredBalls.length === 0 ? (
                    <div className="py-10 text-center text-xs text-[var(--color-text-muted)]">
                      No deliveries match the selected filter in the last {balls.length} balls.
                    </div>
                  ) : (
                    <ul className="mt-3 divide-y divide-[var(--color-border)] max-h-[700px] overflow-y-auto pr-1">
                      {filteredBalls.map((b) => {
                  const comm = commentaries[b.seq];
                  const overBallLabel = b.legalBallNo
                    ? `${b.over - 1}.${b.legalBallNo}`
                    : `${b.over - 1}.${b.delivery}*`;

                  return (
                    <li key={b.seq} className="py-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span
                            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-xs font-extrabold tabular-nums ${
                              b.isWicket
                                ? 'bg-[var(--color-danger)] text-white'
                                : b.batterRuns >= 4
                                  ? 'bg-[var(--color-primary)] text-white'
                                  : 'border border-[var(--color-border)] bg-[var(--color-surface-elevated)] text-[var(--color-text-primary)]'
                            }`}
                          >
                            {b.isWicket ? 'W' : b.totalRuns}
                          </span>
                          <div>
                            <div className="text-xs font-bold text-[var(--color-text-primary)]">
                              <span className="tabular-nums text-[var(--color-primary)]">
                                {overBallLabel}
                              </span>
                              {' · '}
                              <span>
                                {b.bowler} to {b.batter}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11px] text-[var(--color-text-muted)]">
                              Seq #{b.seq} · Score {b.score.runs}/{b.score.wickets}
                              {!b.isLegal && (
                                <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800">
                                  {b.wideRuns > 0 ? 'Wide' : 'No-ball'}
                                </span>
                              )}
                              {b.isWicket && (
                                <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 font-semibold text-[var(--color-danger)]">
                                  Wicket ({b.wicketType?.replace('_', ' ')})
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="mt-2 pl-11 text-xs text-[var(--color-text-secondary)]">
                        {comm ? (
                          <div className="flex items-start justify-between gap-2">
                            <p>{comm.text}</p>
                            <span className="shrink-0 rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--color-text-muted)]">
                              {comm.source}
                            </span>
                          </div>
                        ) : (
                          <span className="italic text-[var(--color-text-muted)]">
                            Generating commentary...
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
                  )}
                </>
              );
            })()}
          </div>
        </section>

        {/* Right Column: Predictions, Leaderboard, Chat, Ask */}
        <div className="min-w-0 lg:col-span-5 space-y-4">
          {/* Predictions & Leaderboard */}
          <section
            id="predict"
            aria-label="Predictions and Leaderboard"
            className={`${activeTab === 'predict' ? 'block' : 'hidden lg:block'}`}
          >
            <div className="rounded-md border border-[var(--color-border)] bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-2.5">
                <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[var(--color-primary)]">
                  <Trophy className="h-4 w-4 text-amber-500" aria-hidden="true" />
                  <span>Over Predictions</span>
                </h2>
                <span className="text-[11px] font-medium text-[var(--color-text-muted)]">
                  10 exact · 3 adjacent
                </span>
              </div>

              {!user ? (
                <div className="mt-3 rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-3.5 text-xs text-[var(--color-text-secondary)]">
                  <Link href="/login" className="font-bold text-[var(--color-primary)] hover:underline">
                    Sign in
                  </Link>{' '}
                  to predict runs in upcoming overs and climb the leaderboard.
                </div>
              ) : openWindows.length === 0 ? (
                <div className="mt-3 flex items-center gap-2 rounded border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800">
                  <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>All active over windows are currently locked. Next window opens soon.</span>
                </div>
              ) : (
                <div className="mt-3 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-[var(--color-text-secondary)]">Target Over:</span>
                    {openWindows.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => setSelectedOver(w.over)}
                        className={`rounded px-2.5 py-1 text-xs font-bold tabular-nums ${
                          selectedOver === w.over
                            ? 'bg-[var(--color-primary)] text-white'
                            : 'border border-[var(--color-border)] bg-[var(--color-surface-elevated)] text-[var(--color-text-primary)]'
                        }`}
                      >
                        Over {w.over}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {(['0-5', '6-10', '11+'] as const).map((bucket) => (
                      <button
                        key={bucket}
                        type="button"
                        disabled={predSubmitting || !selectedOver}
                        onClick={() => handlePredict(bucket)}
                        className="rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] py-2 text-xs font-bold text-[var(--color-text-primary)] hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)] disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] transition"
                      >
                        {bucket} runs
                      </button>
                    ))}
                  </div>

                  {predFeedback && (
                    <div
                      role="status"
                      className={`flex items-center gap-2 rounded px-3 py-2 text-xs font-medium ${
                        predFeedback.type === 'success'
                          ? 'border border-[#e8c6c8] bg-[var(--color-success-soft)] text-[var(--color-success)]'
                          : 'border border-red-200 bg-red-50 text-red-800'
                      }`}
                    >
                      {predFeedback.type === 'success' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>{predFeedback.text}</span>
                    </div>
                  )}
                </div>
              )}

              {/* My recent predictions */}
              {predQuery.data?.myPredictions && predQuery.data.myPredictions.length > 0 && (
                <div className="mt-4 border-t border-[var(--color-border)] pt-3">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                    Your Predictions (Innings {innings})
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-xs">
                    {predQuery.data.myPredictions.slice(0, 4).map((p) => (
                      <li key={p.id} className="flex items-center justify-between text-[var(--color-text-secondary)]">
                        <span>
                          Over {p.over}: <strong className="text-[var(--color-text-primary)]">{p.bucket}</strong>
                        </span>
                        <span className="tabular-nums">
                          {p.status === 'scored' ? (
                            <span className="font-bold text-[var(--color-primary)]">
                              +{p.pointsAwarded} pts
                            </span>
                          ) : (
                            <span className="text-[var(--color-text-muted)]">{p.status}</span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Leaderboard */}
              <div className="mt-4 border-t border-[var(--color-border)] pt-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                    Cycle {cycle} Leaderboard
                  </h3>
                  <Link
                    href="/leaderboard"
                    className="text-[11px] font-semibold text-[var(--color-info)] hover:underline"
                  >
                    Full table →
                  </Link>
                </div>
                {leaderboard.length === 0 ? (
                  <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                    No settled predictions yet in this cycle.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1.5 text-xs">
                    {leaderboard.slice(0, 5).map((item) => (
                      <li
                        key={item.userId}
                        className="flex items-center justify-between rounded bg-[var(--color-surface-elevated)] px-3 py-1.5"
                      >
                        <span className="flex items-center gap-2 font-medium text-[var(--color-text-primary)]">
                          <span className="w-5 font-bold tabular-nums text-[var(--color-primary)]">
                            #{item.rank}
                          </span>
                          <span>{item.name}</span>
                        </span>
                        <span className="font-bold tabular-nums text-[var(--color-primary)]">
                          {item.points} pts
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>

          {/* Fan Chat */}
          <section
            id="chat"
            aria-label="Moderated Fan Chat"
            className={`${activeTab === 'chat' ? 'block' : 'hidden lg:block'}`}
          >
            <div className="rounded-md border border-[var(--color-border)] bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-2.5">
                <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[var(--color-primary)]">
                  <MessageSquare className="h-4 w-4 text-[var(--color-info)]" aria-hidden="true" />
                  <span>Fan Chat</span>
                </h2>
                <span className="text-[11px] text-[var(--color-text-muted)]">AI moderated · 5/10s limit</span>
              </div>

              <div className="mt-3 h-52 overflow-y-auto space-y-2 rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-3">
                {chatMessages.length === 0 ? (
                  <p className="text-xs text-[var(--color-text-muted)]">No messages yet. Say hello!</p>
                ) : (
                  chatMessages.map((msg) => (
                    <div key={msg.id} className="text-xs">
                      <span className="font-bold text-[var(--color-primary)]">{msg.name}: </span>
                      <span className="text-[var(--color-text-primary)] break-words">{msg.text}</span>
                    </div>
                  ))
                )}
              </div>

              {chatError && (
                <div
                  role="alert"
                  className="mt-2 rounded border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
                >
                  {chatError}
                </div>
              )}

              {user ? (
                <form onSubmit={handleSendChat} className="mt-3 flex gap-2">
                  <label htmlFor="chat-input" className="sr-only">
                    Chat message
                  </label>
                  <input
                    id="chat-input"
                    type="text"
                    maxLength={500}
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Cheer for your team..."
                    className="flex-1 rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-2 text-xs text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] focus:border-[var(--color-primary)] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={chatSending || !chatText.trim()}
                    className="inline-flex items-center gap-1 rounded bg-[var(--color-primary)] px-3 py-2 text-xs font-bold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Send</span>
                  </button>
                </form>
              ) : (
                <p className="mt-3 text-xs text-[var(--color-text-secondary)]">
                  <Link href="/login" className="font-bold text-[var(--color-primary)] hover:underline">
                    Sign in
                  </Link>{' '}
                  to join the live fan chat.
                </p>
              )}
            </div>
          </section>

          {/* Ask the Match + Voice Ask + Read Aloud Toggle */}
          <section
            id="ask"
            aria-label="Ask the Match"
            className={`${activeTab === 'ask' ? 'block' : 'hidden lg:block'}`}
          >
            <div className="rounded-md border border-[var(--color-border)] bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-2.5">
                <div className="flex items-center gap-2">
                  <img
                    src="/krikbuzz-mascot.svg"
                    alt=""
                    width={28}
                    height={28}
                    className="h-7 w-7 shrink-0"
                  />
                  <h2 className="flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wider text-[var(--color-primary)]">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>Ask the Match</span>
                  </h2>
                </div>
                <span className="text-[11px] text-[var(--color-text-muted)]">Grounded DB Q&amp;A · Voice</span>
              </div>

              {user ? (
                <form onSubmit={handleAsk} className="mt-3 space-y-3">
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Suggested match questions">
                    {[
                      'Who is the top scorer?',
                      'What is the current score?',
                      'How many wickets have fallen?',
                    ].map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => setAskInput(prompt)}
                        className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--color-text-secondary)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] transition"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <label htmlFor="ask-input" className="sr-only">
                      Ask a question about the match
                    </label>
                    <input
                      id="ask-input"
                      type="text"
                      maxLength={300}
                      value={askInput}
                      onChange={(e) => setAskInput(e.target.value)}
                      placeholder="e.g. Who is the top scorer?"
                      className="flex-1 rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-2 text-xs text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] focus:border-[var(--color-primary)] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleVoiceAsk}
                      aria-pressed={listening}
                      aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                      title={listening ? 'Listening — click to stop' : 'Click to start voice input'}
                      className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-2 text-xs font-bold transition ${
                        listening
                          ? 'border-red-400 bg-red-50 text-[var(--color-danger)] animate-pulse'
                          : 'border-[var(--color-border)] bg-[var(--color-surface-elevated)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                      }`}
                    >
                      {listening ? (
                        <>
                          <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="submit"
                      disabled={askLoading || !askInput.trim()}
                      className="rounded bg-[var(--color-info)] px-3 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
                    >
                      {askLoading ? '...' : 'Ask'}
                    </button>
                  </div>

                  {askError && (
                    <div
                      role="alert"
                      className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
                    >
                      {askError}
                    </div>
                  )}

                  {askAnswer && (
                    <div className="flex items-start justify-between gap-2 rounded border border-[#e8c6c8] bg-[var(--color-primary-soft)] p-3 text-xs text-[var(--color-text-primary)]">
                      <p className="font-medium">{askAnswer}</p>
                      <button
                        type="button"
                        onClick={handleSpeakAnswer}
                        aria-pressed={speaking}
                        aria-label={speaking ? 'Stop reading answer aloud' : 'Read answer aloud'}
                        title={speaking ? 'Speaking — click to stop' : 'Read answer aloud'}
                        className={`inline-flex shrink-0 items-center gap-1 rounded px-2 py-1 text-xs font-bold transition ${
                          speaking
                            ? 'bg-red-100 text-[var(--color-danger)] animate-pulse'
                            : 'bg-white text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]'
                        }`}
                      >
                        {speaking ? (
                          <>
                            <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Stop</span>
                          </>
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  )}
                </form>
              ) : (
                <p className="mt-3 text-xs text-[var(--color-text-secondary)]">
                  <Link href="/login" className="font-bold text-[var(--color-primary)] hover:underline">
                    Sign in
                  </Link>{' '}
                  to ask grounded questions about live match stats.
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
