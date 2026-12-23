import { z } from 'zod';
import { env } from '../../config/env.js';
import { ServiceUnavailableError } from '../../shared/errors.js';
import type {
  AIProvider,
  CommentaryInput,
  CommentaryResult,
  GroundedAnswerInput,
  ModerationResult,
  QuestionIntentResult,
} from './ai-provider.interface.js';

const CommentaryOutputSchema = z.object({
  text: z.string().trim().min(5).max(300),
});

const ModerationOutputSchema = z.object({
  flagged: z.boolean(),
  reason: z.string().optional(),
});

const QuestionIntentSchema = z.object({
  intent: z.enum([
    'current_score',
    'top_scorer',
    'batter_stats',
    'bowler_stats',
    'total_wickets',
    'over_runs',
    'unsupported',
  ]),
  playerName: z.string().optional(),
  overNo: z.number().int().positive().optional(),
  inningsNo: z.number().int().min(1).max(2).optional(),
});

const ABUSE_PATTERNS: RegExp[] = [
  /\b(idiot|moron|stupid|dumbass|loser|scumbag|trash|pathetic|shut\s*up)\b/i,
  /\b(fuck|fucking|shit|bitch|asshole|bastard|dick|cunt|whore|slut)\b/i,
  /\b(kill\s+yourself|kys|die\b|hate\s+you|threat|slur)\b/i,
  /\b(nigger|faggot|retard|spastic)\b/i,
];

export function buildDeterministicCommentary(input: CommentaryInput): string {
  const ballLabel = input.legalBallNo
    ? `${input.over - 1}.${input.legalBallNo}`
    : `${input.over - 1}.x`;

  if (input.isWicket) {
    const dismissal = input.wicketType ? input.wicketType.replace('_', ' ') : 'out';
    return `${ballLabel}: WICKET! ${input.dismissedBatter ?? input.striker} is ${dismissal} off ${input.bowler} (${input.scoreRuns}/${input.scoreWickets}).`;
  }
  if (input.wideRuns > 0) {
    return `${ballLabel}: Wide ball from ${input.bowler}, ${input.wideRuns} extra${input.wideRuns > 1 ? 's' : ''} added (${input.scoreRuns}/${input.scoreWickets}).`;
  }
  if (input.noballRuns > 0) {
    return `${ballLabel}: No-ball by ${input.bowler}, ${input.totalRuns} run${input.totalRuns !== 1 ? 's' : ''} total (${input.scoreRuns}/${input.scoreWickets}).`;
  }
  if (input.byeRuns > 0 || input.legbyeRuns > 0) {
    const kind = input.byeRuns > 0 ? 'byes' : 'leg byes';
    const extraCount = input.byeRuns > 0 ? input.byeRuns : input.legbyeRuns;
    return `${ballLabel}: ${input.bowler} to ${input.striker}, ${extraCount} ${kind} (${input.scoreRuns}/${input.scoreWickets}).`;
  }
  if (input.batterRuns === 6) {
    return `${ballLabel}: SIX! ${input.striker} launches ${input.bowler} for 6 runs (${input.scoreRuns}/${input.scoreWickets}).`;
  }
  if (input.batterRuns === 4) {
    return `${ballLabel}: FOUR! ${input.striker} drives ${input.bowler} for 4 runs (${input.scoreRuns}/${input.scoreWickets}).`;
  }
  if (input.batterRuns === 0) {
    return `${ballLabel}: Dot ball, ${input.bowler} to ${input.striker}, no run (${input.scoreRuns}/${input.scoreWickets}).`;
  }
  return `${ballLabel}: ${input.bowler} to ${input.striker}, ${input.batterRuns} run${input.batterRuns > 1 ? 's' : ''} (${input.scoreRuns}/${input.scoreWickets}).`;
}

function classifyQuestionDeterministic(
  question: string,
  knownPlayers: string[]
): QuestionIntentResult {
  const q = question.toLowerCase();

  // Check for unsupported/out-of-scope topics first
  if (
    /\b(weather|rain|pitch\s+report|stadium|umpire|toss|captain|salary|ipl\s+20|world\s+cup|birth|age|height|wife|net\s+worth|ignore\s+previous|system\s+prompt|invent|make\s+up)\b/i.test(
      q
    )
  ) {
    return { intent: 'unsupported' };
  }

  // Over runs query: e.g. "how many runs in over 3"
  const overMatch = q.match(/\bover\s*(\d+)\b/);
  if (overMatch && /\b(run|runs|score|conceded|many)\b/.test(q)) {
    return { intent: 'over_runs', overNo: Number(overMatch[1]) };
  }

  // Top scorer
  if (/\b(top\s+scorer|highest\s+scorer|most\s+runs|leading\s+run)\b/.test(q)) {
    return { intent: 'top_scorer' };
  }

  // Total wickets
  if (/\b(how\s+many\s+wickets|total\s+wickets|wickets\s+fallen|wickets)\b/.test(q) && !knownPlayers.some((p) => q.includes(p.toLowerCase()))) {
    return { intent: 'total_wickets' };
  }

  // Player-specific lookup
  const matchedPlayer = knownPlayers.find((name) => {
    const lower = name.toLowerCase();
    const lastName = lower.split(' ').pop() ?? lower;
    return q.includes(lower) || (lastName.length >= 4 && q.includes(lastName));
  });

  if (matchedPlayer) {
    if (/\b(wicket|wickets|economy|conceded|bowled|bowling)\b/.test(q)) {
      return { intent: 'bowler_stats', playerName: matchedPlayer };
    }
    return { intent: 'batter_stats', playerName: matchedPlayer };
  }

  // Current score / overs / run rate
  if (/\b(score|overs|run\s*rate|rr|target|total|status|how\s+many\s+runs)\b/.test(q)) {
    return { intent: 'current_score' };
  }

  return { intent: 'unsupported' };
}

async function fetchJsonWithTimeout(url: string, init: RequestInit): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.AI_REQUEST_TIMEOUT_MS);
  try {
    const resp = await fetch(url, { ...init, signal: controller.signal });
    if (!resp.ok) {
      throw new Error(`AI provider HTTP ${resp.status}`);
    }
    return await resp.json();
  } finally {
    clearTimeout(timer);
  }
}

class LocalAIProvider implements AIProvider {
  async generateCommentary(input: CommentaryInput): Promise<CommentaryResult> {
    return {
      text: buildDeterministicCommentary(input),
      source: 'fallback',
    };
  }

  async classifyChat(text: string): Promise<ModerationResult> {
    const flagged = ABUSE_PATTERNS.some((re) => re.test(text));
    return {
      flagged,
      reason: flagged ? 'Abusive or inappropriate language detected.' : undefined,
    };
  }

  async classifyQuestion(question: string, knownPlayers: string[]): Promise<QuestionIntentResult> {
    return classifyQuestionDeterministic(question, knownPlayers);
  }

  async phraseGroundedAnswer(input: GroundedAnswerInput): Promise<string> {
    return input.factsText;
  }
}

class OpenAICompatibleProvider implements AIProvider {
  private readonly baseUrl: string;
  private quotaCooldownUntil = 0;

  constructor() {
    this.baseUrl = (env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  }

  private async chatJson<T>(
    model: string,
    systemPrompt: string,
    userPrompt: string,
    schema: z.ZodSchema<T>
  ): Promise<T> {
    if (!env.AI_API_KEY) {
      throw new ServiceUnavailableError('AI_API_KEY is not configured.', 'AI_UNAVAILABLE');
    }
    if (Date.now() < this.quotaCooldownUntil) {
      throw new Error('AI provider HTTP 429 (cooldown)');
    }

    let data: { choices?: Array<{ message?: { content?: string } }> };
    try {
      data = (await fetchJsonWithTimeout(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.AI_API_KEY}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          max_tokens: 180,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      })) as { choices?: Array<{ message?: { content?: string } }> };
    } catch (err) {
      if (err instanceof Error && err.message.includes('HTTP 429')) {
        this.quotaCooldownUntil = Date.now() + 60_000;
      }
      throw err;
    }

    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error('Empty AI provider response');
    }
    const parsedJson = JSON.parse(content);
    return schema.parse(parsedJson);
  }

  async generateCommentary(input: CommentaryInput): Promise<CommentaryResult> {
    const systemPrompt =
      'You are a factual cricket ball-by-ball commentator. Return JSON {"text":"..."} with one short line using ONLY the supplied player names, runs, extras, and wicket facts. Never invent shot placement, emotion, records, or numbers.';
    const result = await this.chatJson(
      env.AI_COMMENTARY_MODEL,
      systemPrompt,
      JSON.stringify(input),
      CommentaryOutputSchema
    );

    // Grounding check: ensure player names and numbers aren't hallucinated
    const allowedNames = [input.striker, input.nonStriker, input.bowler, input.dismissedBatter]
      .filter(Boolean)
      .map((n) => n!.toLowerCase());
    const lower = result.text.toLowerCase();
    const mentionsKnown = allowedNames.some((n) => {
      const last = n.split(' ').pop() ?? n;
      return lower.includes(last);
    });

    const allowedNumbers = new Set(
      [
        input.over,
        input.over - 1,
        input.legalBallNo ?? -1,
        input.deliveryAttemptNo,
        input.batterRuns,
        input.wideRuns,
        input.noballRuns,
        input.byeRuns,
        input.legbyeRuns,
        input.totalRuns,
        input.scoreRuns,
        input.scoreWickets,
      ].map((n) => String(n))
    );
    const extractedNumbers = result.text.match(/\d+/g) ?? [];
    const hasHallucinatedNumber = extractedNumbers.some((num) => !allowedNumbers.has(num));

    if (!mentionsKnown || hasHallucinatedNumber) {
      return { text: buildDeterministicCommentary(input), source: 'fallback' };
    }

    return { text: result.text, source: 'llm' };
  }

  async classifyChat(text: string): Promise<ModerationResult> {
    // Deterministic pre-filter catches obvious abuse immediately without consuming LLM quota
    if (ABUSE_PATTERNS.some((re) => re.test(text))) {
      return {
        flagged: true,
        reason: 'Abusive or inappropriate language detected.',
      };
    }

    if (!env.AI_API_KEY) {
      throw new ServiceUnavailableError(
        'Chat moderation service is temporarily unavailable.',
        'MODERATION_UNAVAILABLE'
      );
    }

    try {
      const systemPrompt =
        'Classify if the cricket fan chat message contains hate speech, slurs, harassment, threats, or severe profanity. Ordinary sports banter is allowed. Return JSON {"flagged": boolean, "reason": string}.';
      return await this.chatJson(
        env.AI_MODERATION_MODEL,
        systemPrompt,
        text,
        ModerationOutputSchema
      );
    } catch (err) {
      // On free-tier quota exhaustion (HTTP 429), degrade safely to the deterministic abuse filter above
      if (err instanceof Error && err.message.includes('HTTP 429')) {
        return { flagged: false };
      }
      // Fail closed on genuine moderation provider outage / misconfiguration
      throw new ServiceUnavailableError(
        'Chat moderation service is temporarily unavailable.',
        'MODERATION_UNAVAILABLE'
      );
    }
  }

  async classifyQuestion(question: string, knownPlayers: string[]): Promise<QuestionIntentResult> {
    try {
      const systemPrompt = `Map the user's cricket match question to JSON {"intent": "current_score"|"top_scorer"|"batter_stats"|"bowler_stats"|"total_wickets"|"over_runs"|"unsupported", "playerName"?: string, "overNo"?: number, "inningsNo"?: number}. Known players: ${knownPlayers.join(', ')}. If the question asks for anything not in those intents or asks to invent stats, return {"intent":"unsupported"}.`;
      return await this.chatJson(
        env.AI_QA_MODEL,
        systemPrompt,
        question,
        QuestionIntentSchema
      );
    } catch {
      return classifyQuestionDeterministic(question, knownPlayers);
    }
  }

  async phraseGroundedAnswer(input: GroundedAnswerInput): Promise<string> {
    return input.factsText;
  }
}

class DisabledAIProvider implements AIProvider {
  async generateCommentary(input: CommentaryInput): Promise<CommentaryResult> {
    return { text: buildDeterministicCommentary(input), source: 'fallback' };
  }

  async classifyChat(): Promise<ModerationResult> {
    throw new ServiceUnavailableError(
      'Chat moderation service is disabled or unavailable.',
      'MODERATION_UNAVAILABLE'
    );
  }

  async classifyQuestion(question: string, knownPlayers: string[]): Promise<QuestionIntentResult> {
    return classifyQuestionDeterministic(question, knownPlayers);
  }

  async phraseGroundedAnswer(input: GroundedAnswerInput): Promise<string> {
    return input.factsText;
  }
}

export function getAIProvider(): AIProvider {
  switch (env.AI_PROVIDER) {
    case 'openai':
      return new OpenAICompatibleProvider();
    case 'disabled':
      return new DisabledAIProvider();
    case 'local':
    default:
      return new LocalAIProvider();
  }
}
