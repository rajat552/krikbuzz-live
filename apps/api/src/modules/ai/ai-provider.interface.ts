export interface CommentaryInput {
  matchId: string;
  ballSeq: number;
  over: number;
  legalBallNo: number | null;
  deliveryAttemptNo: number;
  striker: string;
  nonStriker: string;
  bowler: string;
  batterRuns: number;
  wideRuns: number;
  noballRuns: number;
  byeRuns: number;
  legbyeRuns: number;
  totalRuns: number;
  isLegal: boolean;
  isWicket: boolean;
  wicketType: string | null;
  dismissedBatter: string | null;
  scoreRuns: number;
  scoreWickets: number;
  oversDisplay: string;
}

export interface CommentaryResult {
  text: string;
  source: 'llm' | 'fallback';
}

export interface ModerationResult {
  flagged: boolean;
  reason?: string;
}

export type AskIntent =
  | 'current_score'
  | 'top_scorer'
  | 'top_bowler'
  | 'batter_stats'
  | 'bowler_stats'
  | 'total_wickets'
  | 'over_runs'
  | 'partnership'
  | 'extras_boundaries'
  | 'recent_over'
  | 'chase_status'
  | 'unsupported';

export interface QuestionIntentResult {
  intent: AskIntent;
  playerName?: string;
  overNo?: number;
  inningsNo?: number;
}

export interface GroundedAnswerInput {
  question: string;
  factsText: string;
}

export interface AIProvider {
  generateCommentary(input: CommentaryInput): Promise<CommentaryResult>;
  classifyChat(text: string): Promise<ModerationResult>;
  classifyQuestion(question: string, knownPlayers: string[]): Promise<QuestionIntentResult>;
  phraseGroundedAnswer(input: GroundedAnswerInput): Promise<string>;
}
