import { z } from 'zod';

export const RoleSchema = z.enum(['fan', 'admin']);
export type Role = z.infer<typeof RoleSchema>;

export const PredictionBucketSchema = z.enum(['0-5', '6-10', '11+']);
export type PredictionBucket = z.infer<typeof PredictionBucketSchema>;

export const SignupRequestSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
  name: z.string().trim().min(1).max(80),
});
export type SignupRequest = z.infer<typeof SignupRequestSchema>;

export const LoginRequestSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const PredictionRequestSchema = z.object({
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(1).max(50),
  bucket: PredictionBucketSchema,
});
export type PredictionRequest = z.infer<typeof PredictionRequestSchema>;

export const ChatRequestSchema = z.object({
  text: z.string().trim().min(1).max(500),
});
export type ChatRequest = z.infer<typeof ChatRequestSchema>;

export const AskRequestSchema = z.object({
  question: z.string().trim().min(1).max(300),
});
export type AskRequest = z.infer<typeof AskRequestSchema>;

export const ScoreProjectionSchema = z.object({
  runs: z.number().int().nonnegative(),
  wickets: z.number().int().nonnegative(),
  legalBalls: z.number().int().nonnegative(),
  overs: z.string(),
  runRate: z.number().nonnegative(),
  targetRuns: z.number().int().positive().nullable().optional(),
});
export type ScoreProjection = z.infer<typeof ScoreProjectionSchema>;

export const BallFrameSchema = z.object({
  type: z.literal('ball'),
  seq: z.number().int().nonnegative(),
  matchId: z.string(),
  cycle: z.number().int().positive(),
  innings: z.number().int().positive(),
  over: z.number().int().positive(),
  delivery: z.number().int().positive(),
  legalBallNo: z.number().int().positive().nullable(),
  batter: z.string(),
  nonStriker: z.string(),
  bowler: z.string(),
  batterRuns: z.number().int().nonnegative(),
  wideRuns: z.number().int().nonnegative(),
  noballRuns: z.number().int().nonnegative(),
  byeRuns: z.number().int().nonnegative(),
  legbyeRuns: z.number().int().nonnegative(),
  extras: z.number().int().nonnegative(),
  totalRuns: z.number().int().nonnegative(),
  isLegal: z.boolean(),
  isWicket: z.boolean(),
  wicketType: z.string().nullable(),
  dismissedBatter: z.string().nullable(),
  createdAt: z.string(),
  score: ScoreProjectionSchema,
});
export type BallFrame = z.infer<typeof BallFrameSchema>;

export const CommentaryFrameSchema = z.object({
  type: z.literal('commentary'),
  matchId: z.string(),
  ballSeq: z.number().int().nonnegative(),
  text: z.string(),
  source: z.enum(['llm', 'fallback']),
  createdAt: z.string(),
});
export type CommentaryFrame = z.infer<typeof CommentaryFrameSchema>;

export const ChatFrameSchema = z.object({
  type: z.literal('chat'),
  matchId: z.string(),
  messageId: z.string(),
  userId: z.string(),
  name: z.string(),
  text: z.string(),
  createdAt: z.string(),
});
export type ChatFrame = z.infer<typeof ChatFrameSchema>;

export const LeaderboardItemSchema = z.object({
  rank: z.number().int().positive(),
  userId: z.string(),
  name: z.string(),
  points: z.number().int().nonnegative(),
  exactCount: z.number().int().nonnegative().optional(),
});
export type LeaderboardItem = z.infer<typeof LeaderboardItemSchema>;

export const LeaderboardFrameSchema = z.object({
  type: z.literal('leaderboard'),
  matchId: z.string(),
  cycle: z.number().int().positive(),
  innings: z.number().int().positive(),
  items: z.array(LeaderboardItemSchema),
});
export type LeaderboardFrame = z.infer<typeof LeaderboardFrameSchema>;

export const PredictionLockedFrameSchema = z.object({
  type: z.literal('prediction_locked'),
  matchId: z.string(),
  cycle: z.number().int().positive(),
  innings: z.number().int().positive(),
  over: z.number().int().positive(),
});
export type PredictionLockedFrame = z.infer<typeof PredictionLockedFrameSchema>;

export const MatchStateFrameSchema = z.object({
  type: z.literal('match_state'),
  matchId: z.string(),
  cycle: z.number().int().positive(),
  innings: z.number().int().positive(),
  status: z.string(),
  score: ScoreProjectionSchema,
});
export type MatchStateFrame = z.infer<typeof MatchStateFrameSchema>;

export const InningsSummaryFrameSchema = z.object({
  type: z.literal('innings_summary'),
  matchId: z.string(),
  cycle: z.number().int().positive(),
  innings: z.number().int().positive(),
  battingTeam: z.string(),
  scoreText: z.string(),
  highlights: z.array(z.string()).length(3),
  createdAt: z.string(),
});
export type InningsSummaryFrame = z.infer<typeof InningsSummaryFrameSchema>;

export const WsErrorFrameSchema = z.object({
  type: z.literal('error'),
  code: z.string(),
  message: z.string(),
});
export type WsErrorFrame = z.infer<typeof WsErrorFrameSchema>;

export type WsFrame =
  | BallFrame
  | CommentaryFrame
  | ChatFrame
  | LeaderboardFrame
  | PredictionLockedFrame
  | MatchStateFrame
  | InningsSummaryFrame
  | WsErrorFrame;
