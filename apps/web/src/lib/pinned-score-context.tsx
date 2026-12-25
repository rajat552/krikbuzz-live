'use client';

import type { WsFrame } from '@krikbuzz/contracts';
import { useRouter } from 'next/navigation';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { WS_BASE_URL } from './api-client';
import {
  buildPinnedSnapshot,
  detectPinCapabilities,
  drawScoreboardToCanvas,
  shouldUpdatePinnedSeq,
  type PinCapabilities,
  type PinConnectionStatus,
  type PinMode,
  type PinnedScoreSnapshot,
} from './pip-capabilities';
import { useTheme } from './theme-context';

interface DocumentPictureInPictureApi {
  requestWindow: (options?: { width?: number; height?: number }) => Promise<Window>;
  window?: Window | null;
}

interface PinnedScoreContextValue {
  capabilities: PinCapabilities;
  pinnedState: PinnedScoreSnapshot | null;
  pinMode: PinMode | null;
  isPinning: boolean;
  notice: string | null;
  clearNotice: () => void;
  pinMatch: (initialSnapshot: PinnedScoreSnapshot) => Promise<void>;
  unpin: () => void;
  syncFromMatchCentre: (snapshot: PinnedScoreSnapshot) => void;
  registerMatchCentreOwner: (matchId: string) => void;
  unregisterMatchCentreOwner: (matchId: string) => void;
}

const PinnedScoreContext = createContext<PinnedScoreContextValue | null>(null);

function renderDocPiPContent(
  pipWin: Window,
  snap: PinnedScoreSnapshot,
  isDark: boolean,
  onOpenMatch: () => void,
  onUnpin: () => void
) {
  const doc = pipWin.document;
  doc.title = `${snap.battingTeamShort} ${snap.score.runs}/${snap.score.wickets} (${snap.score.overs}) · Krikbuzz Live`;

  const bg = isDark ? '#171413' : '#FAF8F5';
  const surface = isDark ? '#221E1C' : '#FFFFFF';
  const elevated = isDark ? '#2C2623' : '#F3EFE9';
  const border = isDark ? '#3B3431' : '#E3DDD5';
  const textPrimary = isDark ? '#F5F2ED' : '#1F1B1A';
  const textSecondary = isDark ? '#C7BDB5' : '#574F4A';
  const crimson = '#8B1E24';
  const gold = '#C47F17';

  doc.body.style.margin = '0';
  doc.body.style.padding = '0';
  doc.body.style.background = bg;
  doc.body.style.color = textPrimary;
  doc.body.style.fontFamily = 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif';

  // Build or reuse root container safely without innerHTML
  let root = doc.getElementById('krikbuzz-pip-root');
  if (!root) {
    root = doc.createElement('div');
    root.id = 'krikbuzz-pip-root';
    doc.body.replaceChildren(root);
  }
  root.replaceChildren();
  root.style.display = 'flex';
  root.style.flexDirection = 'column';
  root.style.minHeight = '100vh';
  root.style.boxSizing = 'border-box';

  // Header bar
  const header = doc.createElement('div');
  header.style.display = 'flex';
  header.style.alignItems = 'center';
  header.style.justifyContent = 'space-between';
  header.style.padding = '8px 12px';
  header.style.background = crimson;
  header.style.color = '#FFFFFF';
  header.style.fontSize = '12px';
  header.style.fontWeight = '700';

  const brand = doc.createElement('span');
  brand.textContent = 'krikbuzz.live';

  const statusWrap = doc.createElement('span');
  statusWrap.style.display = 'inline-flex';
  statusWrap.style.alignItems = 'center';
  statusWrap.style.gap = '6px';
  statusWrap.style.fontSize = '11px';

  const dot = doc.createElement('span');
  dot.style.width = '7px';
  dot.style.height = '7px';
  dot.style.borderRadius = '999px';
  dot.style.background = snap.connStatus === 'live' ? '#4ADE80' : '#FBBF24';

  const statusText = doc.createElement('span');
  statusText.textContent =
    snap.connStatus === 'live'
      ? `${snap.statusLabel} · #${snap.seq}`
      : `${snap.connStatus.toUpperCase()} · #${snap.seq}`;

  statusWrap.append(dot, statusText);
  header.append(brand, statusWrap);

  // Body card
  const body = doc.createElement('div');
  body.style.flex = '1';
  body.style.margin = '10px';
  body.style.padding = '10px 12px';
  body.style.borderRadius = '8px';
  body.style.background = surface;
  body.style.border = `1px solid ${border}`;
  body.style.display = 'flex';
  body.style.flexDirection = 'column';
  body.style.justifyContent = 'space-between';
  body.style.gap = '8px';

  const meta = doc.createElement('div');
  meta.style.display = 'flex';
  meta.style.justifyContent = 'space-between';
  meta.style.fontSize = '11px';
  meta.style.color = textSecondary;
  const metaLeft = doc.createElement('span');
  metaLeft.textContent = `Cycle ${snap.cycle} · Inn ${snap.innings}${
    snap.score.targetRuns ? ` · Target ${snap.score.targetRuns}` : ''
  }`;
  const metaRight = doc.createElement('span');
  metaRight.textContent = `${snap.battingTeamShort} vs ${snap.bowlingTeamShort}`;
  meta.append(metaLeft, metaRight);

  const scoreRow = doc.createElement('div');
  scoreRow.style.display = 'flex';
  scoreRow.style.alignItems = 'baseline';
  scoreRow.style.justifyContent = 'space-between';

  const scoreLeft = doc.createElement('div');
  scoreLeft.style.display = 'flex';
  scoreLeft.style.alignItems = 'baseline';
  scoreLeft.style.gap = '8px';

  const teamBadge = doc.createElement('span');
  teamBadge.textContent = snap.battingTeamShort;
  teamBadge.style.background = snap.battingTeamColor;
  teamBadge.style.color = '#FFFFFF';
  teamBadge.style.fontSize = '11px';
  teamBadge.style.fontWeight = '800';
  teamBadge.style.padding = '2px 7px';
  teamBadge.style.borderRadius = '4px';

  const runsEl = doc.createElement('span');
  runsEl.textContent = `${snap.score.runs}/${snap.score.wickets}`;
  runsEl.style.fontSize = '26px';
  runsEl.style.fontWeight = '800';
  runsEl.style.fontVariantNumeric = 'tabular-nums';

  const oversEl = doc.createElement('span');
  oversEl.textContent = `(${snap.score.overs} ov)`;
  oversEl.style.fontSize = '13px';
  oversEl.style.fontWeight = '600';
  oversEl.style.color = textSecondary;

  scoreLeft.append(teamBadge, runsEl, oversEl);

  const crrEl = doc.createElement('span');
  crrEl.textContent = `CRR ${snap.score.runRate.toFixed(2)}`;
  crrEl.style.fontSize = '12px';
  crrEl.style.fontWeight = '800';
  crrEl.style.color = gold;

  scoreRow.append(scoreLeft, crrEl);

  const ballEl = doc.createElement('div');
  ballEl.textContent = snap.lastBallText ?? 'Waiting for next delivery...';
  ballEl.style.fontSize = '11px';
  ballEl.style.fontWeight = '600';
  ballEl.style.padding = '5px 8px';
  ballEl.style.borderRadius = '5px';
  ballEl.style.background = elevated;
  ballEl.style.color =
    snap.lastBallTone === 'wicket'
      ? '#EF4444'
      : snap.lastBallTone === 'boundary'
        ? crimson
        : snap.lastBallTone === 'extra'
          ? gold
          : textPrimary;

  const actions = doc.createElement('div');
  actions.style.display = 'flex';
  actions.style.gap = '8px';
  actions.style.marginTop = '2px';

  const openBtn = doc.createElement('button');
  openBtn.type = 'button';
  openBtn.textContent = 'Open Match Centre';
  openBtn.style.flex = '1';
  openBtn.style.padding = '6px 10px';
  openBtn.style.borderRadius = '6px';
  openBtn.style.border = 'none';
  openBtn.style.background = crimson;
  openBtn.style.color = '#FFFFFF';
  openBtn.style.fontSize = '11px';
  openBtn.style.fontWeight = '700';
  openBtn.style.cursor = 'pointer';
  openBtn.onclick = onOpenMatch;

  const unpinBtn = doc.createElement('button');
  unpinBtn.type = 'button';
  unpinBtn.textContent = 'Unpin';
  unpinBtn.style.padding = '6px 10px';
  unpinBtn.style.borderRadius = '6px';
  unpinBtn.style.border = `1px solid ${border}`;
  unpinBtn.style.background = elevated;
  unpinBtn.style.color = textPrimary;
  unpinBtn.style.fontSize = '11px';
  unpinBtn.style.fontWeight = '600';
  unpinBtn.style.cursor = 'pointer';
  unpinBtn.onclick = onUnpin;

  actions.append(openBtn, unpinBtn);
  body.append(meta, scoreRow, ballEl, actions);
  root.append(header, body);
}

export function PinnedScoreProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [capabilities, setCapabilities] = useState<PinCapabilities>(() =>
    detectPinCapabilities(undefined, undefined)
  );
  const [pinnedState, setPinnedState] = useState<PinnedScoreSnapshot | null>(null);
  const [pinMode, setPinMode] = useState<PinMode | null>(null);
  const [isPinning, setIsPinning] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [matchCentreOwnerId, setMatchCentreOwnerId] = useState<string | null>(null);

  const pipWindowRef = useRef<Window | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const keepaliveTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pinnedRef = useRef<PinnedScoreSnapshot | null>(null);
  const isDarkRef = useRef<boolean>(isDark);

  useEffect(() => {
    setCapabilities(detectPinCapabilities());
  }, []);

  useEffect(() => {
    pinnedRef.current = pinnedState;
  }, [pinnedState]);

  useEffect(() => {
    isDarkRef.current = isDark;
  }, [isDark]);

  const cleanupPipResources = useCallback(() => {
    if (keepaliveTimerRef.current) {
      clearInterval(keepaliveTimerRef.current);
      keepaliveTimerRef.current = null;
    }
    if (pipWindowRef.current) {
      try {
        if (!pipWindowRef.current.closed) {
          pipWindowRef.current.close();
        }
      } catch {
        // ignore close errors
      }
      pipWindowRef.current = null;
    }
    if (typeof document !== 'undefined' && document.pictureInPictureElement === videoRef.current) {
      document.exitPictureInPicture().catch(() => {});
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
  }, []);

  const unpin = useCallback(() => {
    cleanupPipResources();
    setPinnedState(null);
    setPinMode(null);
    setIsPinning(false);
  }, [cleanupPipResources]);

  const clearNotice = useCallback(() => setNotice(null), []);

  const handleOpenMatchFromPiP = useCallback(() => {
    const id = pinnedRef.current?.matchId || 'demo';
    try {
      window.focus();
    } catch {
      // ignore focus error
    }
    router.push(`/match/${id}`);
  }, [router]);

  // Keep Document PiP & Video PiP synchronized whenever pinnedState or theme changes
  useEffect(() => {
    if (!pinnedState || !pinMode) return;
    if (pinMode === 'document-pip' && pipWindowRef.current && !pipWindowRef.current.closed) {
      renderDocPiPContent(
        pipWindowRef.current,
        pinnedState,
        isDark,
        handleOpenMatchFromPiP,
        unpin
      );
    } else if (pinMode === 'video-pip' && canvasRef.current) {
      drawScoreboardToCanvas(canvasRef.current, pinnedState, isDark);
    }
  }, [handleOpenMatchFromPiP, isDark, pinMode, pinnedState, unpin]);

  const pinMatch = useCallback(
    async (initialSnapshot: PinnedScoreSnapshot) => {
      setNotice(null);
      setIsPinning(true);

      // Clean up any existing floating window first to prevent duplicates
      cleanupPipResources();
      setPinnedState(initialSnapshot);

      const caps = detectPinCapabilities();
      setCapabilities(caps);

      // 1. Desktop Document Picture-in-Picture (call synchronously in user gesture)
      if (caps.documentPiP) {
        try {
          const docPiP = (window as unknown as {
            documentPictureInPicture: DocumentPictureInPictureApi;
          }).documentPictureInPicture;
          const pipWin = await docPiP.requestWindow({ width: 360, height: 225 });
          pipWindowRef.current = pipWin;
          setPinMode('document-pip');
          setIsPinning(false);

          renderDocPiPContent(
            pipWin,
            initialSnapshot,
            isDarkRef.current,
            handleOpenMatchFromPiP,
            unpin
          );

          pipWin.addEventListener('pagehide', () => {
            pipWindowRef.current = null;
            setPinnedState(null);
            setPinMode(null);
          });
          return;
        } catch {
          cleanupPipResources();
          setPinMode('in-app');
          setIsPinning(false);
          setNotice(
            'Floating Picture-in-Picture window could not be opened in this view. Showing the in-app scorebar instead.'
          );
          return;
        }
      }

      // 2. Mobile Video Picture-in-Picture (Canvas captureStream -> Video PiP)
      if (caps.videoPiP || caps.safariWebkitPiP) {
        try {
          const canvas = canvasRef.current;
          const video = videoRef.current as
            | (HTMLVideoElement & {
                webkitSetPresentationMode?: (mode: string) => void;
              })
            | null;

          if (canvas && video && typeof canvas.captureStream === 'function') {
            const stream = canvas.captureStream(1);
            // Draw after captureStream so the stream immediately receives a rendered frame
            drawScoreboardToCanvas(canvas, initialSnapshot, isDarkRef.current);
            mediaStreamRef.current = stream;
            video.srcObject = stream;
            video.muted = true;

            await Promise.race([
              video.play(),
              new Promise<void>((_, reject) =>
                setTimeout(() => reject(new Error('Video stream timeout')), 1500)
              ),
            ]);

            if (caps.videoPiP && typeof video.requestPictureInPicture === 'function') {
              await video.requestPictureInPicture();
            } else if (typeof video.webkitSetPresentationMode === 'function') {
              video.webkitSetPresentationMode('picture-in-picture');
            }

            setPinMode('video-pip');
            setIsPinning(false);

            // Light 1.5s keepalive redraw so canvas stream stays active cleanly
            keepaliveTimerRef.current = setInterval(() => {
              if (canvasRef.current && pinnedRef.current) {
                drawScoreboardToCanvas(canvasRef.current, pinnedRef.current, isDarkRef.current);
              }
            }, 1500);

            const onLeave = () => {
              video.removeEventListener('leavepictureinpicture', onLeave);
              unpin();
            };
            video.addEventListener('leavepictureinpicture', onLeave);
            return;
          }
        } catch {
          cleanupPipResources();
          setPinMode('in-app');
          setIsPinning(false);
          setNotice(
            'Floating browser Picture-in-Picture was blocked or unsupported here. Showing the in-app scorebar instead.'
          );
          return;
        }
      }

      // 3. Honest In-App Mini-Scorebar Fallback
      setPinMode('in-app');
      setIsPinning(false);
      setNotice(
        'This browser does not support floating outside-the-browser Picture-in-Picture. Showing the in-app scorebar inside Krikbuzz Live.'
      );
    },
    [cleanupPipResources, handleOpenMatchFromPiP, unpin]
  );

  const syncFromMatchCentre = useCallback((snapshot: PinnedScoreSnapshot) => {
    setPinnedState((prev) => {
      if (!prev || prev.matchId !== snapshot.matchId) return prev;
      if (
        prev.cycle === snapshot.cycle &&
        prev.innings === snapshot.innings &&
        !shouldUpdatePinnedSeq(prev.seq, snapshot.seq)
      ) {
        return prev;
      }
      return snapshot;
    });
  }, []);

  const registerMatchCentreOwner = useCallback((matchId: string) => {
    setMatchCentreOwnerId(matchId);
  }, []);

  const unregisterMatchCentreOwner = useCallback((matchId: string) => {
    setMatchCentreOwnerId((prev) => (prev === matchId ? null : prev));
  }, []);

  // Background WS sync ONLY when pinned AND user is not currently on /match/[pinnedMatchId]
  const pinnedMatchId = pinnedState?.matchId ?? null;
  const shouldOwnBackgroundWs = Boolean(
    pinnedMatchId && pinMode && matchCentreOwnerId !== pinnedMatchId
  );

  useEffect(() => {
    if (!shouldOwnBackgroundWs || !pinnedMatchId) return;

    let closed = false;
    let ws: WebSocket | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

    const setStatus = (connStatus: PinConnectionStatus) => {
      setPinnedState((prev) => (prev && prev.matchId === pinnedMatchId ? { ...prev, connStatus } : prev));
    };

    const connect = () => {
      if (closed) return;
      const since = pinnedRef.current?.seq ?? 0;
      setStatus(attempt === 0 ? 'connecting' : 'reconnecting');

      try {
        ws = new WebSocket(`${WS_BASE_URL}/ws?matchId=${encodeURIComponent(pinnedMatchId)}&since=${since}`);
      } catch {
        setStatus('offline');
        return;
      }

      ws.onopen = () => {
        attempt = 0;
        setStatus('live');
      };

      ws.onmessage = (ev) => {
        try {
          const frame = JSON.parse(String(ev.data)) as WsFrame;
          if (frame.type !== 'ball' || frame.matchId !== pinnedMatchId) return;
          setPinnedState((prev) => {
            if (!prev || prev.matchId !== pinnedMatchId) return prev;
            if (
              prev.cycle === frame.cycle &&
              prev.innings === frame.innings &&
              !shouldUpdatePinnedSeq(prev.seq, frame.seq)
            ) {
              return prev;
            }
            return buildPinnedSnapshot({
              match: {
                id: prev.matchId,
                name: prev.matchName,
                formatOvers: 20,
                status: 'live',
                currentCycle: frame.cycle,
                currentInnings: frame.innings,
                lastSeq: frame.seq,
                teams: [],
                battingTeam: {
                  id: 'bat',
                  teamCode: prev.battingTeamShort,
                  name: prev.battingTeamName,
                  shortName: prev.battingTeamShort,
                  color: prev.battingTeamColor,
                },
                bowlingTeam: {
                  id: 'bowl',
                  teamCode: prev.bowlingTeamShort,
                  name: prev.bowlingTeamName,
                  shortName: prev.bowlingTeamShort,
                  color: prev.bowlingTeamColor,
                },
                score: frame.score,
              },
              score: frame.score,
              cycle: frame.cycle,
              innings: frame.innings,
              seq: frame.seq,
              latestBall: frame,
              connStatus: 'live',
            });
          });
        } catch {
          // ignore malformed frames
        }
      };

      ws.onclose = () => {
        if (closed) return;
        attempt += 1;
        setStatus(attempt >= 3 ? 'stale' : 'reconnecting');
        const delay = Math.min(12_000, 1000 * Math.pow(1.6, attempt));
        retryTimer = setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    connect();

    return () => {
      closed = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (ws) {
        ws.onclose = null;
        ws.onerror = null;
        ws.close();
      }
    };
  }, [pinMode, pinnedMatchId, shouldOwnBackgroundWs]);

  // Cleanup on provider unmount
  useEffect(() => {
    return () => cleanupPipResources();
  }, [cleanupPipResources]);

  return (
    <PinnedScoreContext.Provider
      value={{
        capabilities,
        pinnedState,
        pinMode,
        isPinning,
        notice,
        clearNotice,
        pinMatch,
        unpin,
        syncFromMatchCentre,
        registerMatchCentreOwner,
        unregisterMatchCentreOwner,
      }}
    >
      {children}
      {/* Hidden canvas & video elements kept ready for direct-gesture Mobile Video PiP */}
      <canvas
        ref={canvasRef}
        width={640}
        height={360}
        aria-hidden="true"
        className="pointer-events-none fixed -left-[9999px] -top-[9999px] h-[1px] w-[1px] opacity-0"
      />
      <video
        ref={videoRef}
        muted
        playsInline
        aria-hidden="true"
        className="pointer-events-none fixed -left-[9999px] -top-[9999px] h-[1px] w-[1px] opacity-0"
      />
    </PinnedScoreContext.Provider>
  );
}

export function usePinnedScore() {
  const ctx = useContext(PinnedScoreContext);
  if (!ctx) {
    throw new Error('usePinnedScore must be used inside PinnedScoreProvider');
  }
  return ctx;
}
