import type {
  AskRequest,
  BallFrame,
  ChatRequest,
  LeaderboardItem,
  LoginRequest,
  PredictionBucket,
  PredictionRequest,
  ScoreProjection,
  SignupRequest,
} from '@krikbuzz/contracts';

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export const WS_BASE_URL =
  process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:4000';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('krikbuzz:unauthorized'));
    }
    const code = data?.error?.code || 'API_ERROR';
    const message = data?.error?.message || `Request failed (${res.status})`;
    throw new ApiError(res.status, code, message);
  }
  return data as T;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: 'fan' | 'admin';
}

export interface TeamInfo {
  id: string;
  teamCode: string;
  name: string;
  shortName: string;
  color: string;
}

export interface MatchSummary {
  id: string;
  name: string;
  formatOvers: number;
  status: string;
  currentCycle: number;
  currentInnings: number;
  lastSeq: number;
  teams: TeamInfo[];
  battingTeam: TeamInfo | null;
  bowlingTeam: TeamInfo | null;
  striker?: { id: string; name: string } | null;
  nonStriker?: { id: string; name: string } | null;
  bowler?: { id: string; name: string } | null;
  score: ScoreProjection;
}

export interface PredictionWindowDto {
  id: string;
  over: number;
  status: 'open' | 'locked' | 'settled' | 'cancelled';
  actualRuns: number | null;
  actualBucket: PredictionBucket | null;
}

export interface MyPredictionDto {
  id: string;
  over: number;
  bucket: PredictionBucket;
  pointsAwarded: number;
  status: 'submitted' | 'scored' | 'cancelled';
}

export interface ChatMessageDto {
  id: string;
  matchId: string;
  userId: string;
  name: string;
  text: string;
  createdAt: string;
}

export interface CommentaryDto {
  ballSeq: number;
  text: string;
  source: 'llm' | 'fallback';
  createdAt: string;
}

export interface InningsSummaryDto {
  cycle: number;
  innings: number;
  battingTeam: string;
  scoreText: string;
  highlights: [string, string, string];
  createdAt: string;
}

export interface MatchCycleDto {
  id: string;
  cycle: number;
  status: string;
  startedAt: string;
  completedAt: string | null;
  resultSummary: string | null;
}

export interface BattingStatDto {
  playerId: string | null;
  name: string;
  teamShortName: string | null;
  teamColor: string | null;
  roleLabel: string | null;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
}

export interface BowlingStatDto {
  playerId: string | null;
  name: string;
  teamShortName: string | null;
  teamColor: string | null;
  roleLabel: string | null;
  legalBalls: number;
  overs: string;
  runsConceded: number;
  wickets: number;
  economy: number;
}

export interface MatchPlayerStatsDto {
  cycle: number;
  currentCycle: {
    batting: BattingStatDto[];
    bowling: BowlingStatDto[];
  };
  overall: {
    batting: BattingStatDto[];
    bowling: BowlingStatDto[];
  };
}

export interface InningsScorecardDto {
  inningsNo: number;
  status: string;
  battingTeam: { shortName: string; name: string; color: string };
  bowlingTeam: { shortName: string; name: string; color: string };
  score: ScoreProjection;
  extrasBreakdown: {
    total: number;
    wides: number;
    noballs: number;
    byes: number;
    legByes: number;
    penalties: number;
  };
  batting: Array<{
    name: string;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    strikeRate: number;
    dismissalText: string;
  }>;
  bowling: Array<{
    name: string;
    overs: string;
    maidens: number;
    runsConceded: number;
    wickets: number;
    dots: number;
    economy: number;
  }>;
  yetToBat?: Array<{ name: string; roleLabel: string; batOrder: number }>;
  battingSquad?: Array<{ name: string; roleLabel: string; batOrder: number }>;
  bowlingSquad?: Array<{ name: string; roleLabel: string; batOrder: number }>;
  scoringDistribution?: {
    dots: number;
    onesToThrees: number;
    fours: number;
    sixes: number;
    extrasBalls: number;
  };
  fallOfWickets: Array<{
    wicketNo: number;
    scoreRuns: number;
    overs: string;
    batterName: string;
    wicketType: string;
  }>;
  partnerships: Array<{
    wicketNo: number;
    batter1Name: string;
    batter1Runs: number;
    batter1Balls: number;
    batter2Name: string;
    batter2Runs: number;
    batter2Balls: number;
    runs: number;
    balls: number;
    extras: number;
    isUnbroken: boolean;
  }>;
  overSummaries: Array<{
    overNo: number;
    bowlerName: string;
    runs: number;
    wickets: number;
    cumulativeScore: string;
    balls: Array<{
      seq: number;
      label: string;
      isLegal: boolean;
      isWicket: boolean;
      batterRuns: number;
      wideRuns: number;
      noballRuns: number;
      totalRuns: number;
    }>;
  }>;
}

export interface MatchScorecardDto {
  cycle: number;
  innings: InningsScorecardDto[];
}

export const apiClient = {
  signup: (body: SignupRequest) =>
    request<{ token: string; user: AuthUser }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  login: (body: LoginRequest) =>
    request<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  me: (token: string) =>
    request<{ user: AuthUser }>('/api/me', {}, token),

  getMatches: () => request<{ matches: MatchSummary[] }>('/api/matches'),

  getMatch: (id: string) => request<{ match: MatchSummary }>(`/api/matches/${id}`),

  getBalls: (id: string, since = 0) =>
    request<{ balls: BallFrame[] }>(`/api/matches/${id}/balls?since=${since}`),

  getCommentaries: (id: string) =>
    request<{ commentaries: CommentaryDto[] }>(`/api/matches/${id}/commentaries`),

  getInningsSummary: (id: string) =>
    request<{ summary: InningsSummaryDto | null }>(`/api/matches/${id}/summary`),

  getMatchCycles: (id: string) =>
    request<{ cycles: MatchCycleDto[] }>(`/api/matches/${id}/cycles`),

  getPlayerStats: (id: string) =>
    request<MatchPlayerStatsDto>(`/api/matches/${id}/player-stats`),

  getMatchScorecard: (id: string) =>
    request<MatchScorecardDto>(`/api/matches/${id}/scorecard`),

  getHealth: () => request<{ status: string }>('/api/health'),

  getPredictionState: (id: string, token?: string | null) =>
    request<{
      cycle: number;
      innings: number;
      windows: PredictionWindowDto[];
      recentSettled?: Array<{
        over: number;
        actualRuns: number;
        actualBucket: PredictionBucket | null;
      }>;
      myPredictions: MyPredictionDto[];
    }>(
      token ? `/api/matches/${id}/predictions/mine` : `/api/matches/${id}/predictions/state`,
      {},
      token
    ),

  submitPrediction: (id: string, body: PredictionRequest, token: string) =>
    request<{ prediction: MyPredictionDto }>(
      `/api/matches/${id}/predictions`,
      { method: 'POST', body: JSON.stringify(body) },
      token
    ),

  getLeaderboard: (id: string) =>
    request<{ cycle: number; leaderboard: LeaderboardItem[] }>(
      `/api/matches/${id}/leaderboard`
    ),

  getOverallLeaderboard: (id: string) =>
    request<{ leaderboard: LeaderboardItem[] }>(
      `/api/matches/${id}/leaderboard/overall`
    ),

  getChatHistory: (id: string) =>
    request<{ messages: ChatMessageDto[] }>(`/api/matches/${id}/chat`),

  sendChat: (id: string, body: ChatRequest, token: string) =>
    request<{ message: ChatMessageDto }>(
      `/api/matches/${id}/chat`,
      { method: 'POST', body: JSON.stringify(body) },
      token
    ),

  askMatch: (id: string, body: AskRequest, token?: string | null) =>
    request<{ answer: string }>(
      `/api/matches/${id}/ask`,
      { method: 'POST', body: JSON.stringify(body) },
      token
    ),

  simulateMatch: (id: string, token: string) =>
    request<{ status: string }>(
      `/api/matches/${id}/simulate`,
      { method: 'POST' },
      token
    ),
};
