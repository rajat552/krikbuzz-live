export interface OnboardingStepConfig {
  id: 'welcome' | 'live-match' | 'commentary-scorecard' | 'predictions' | 'fan-ai';
  stepNumber: number;
  title: string;
  badge: string;
  route: string;
  mobileTab?: 'feed' | 'scorecard' | 'overs' | 'analytics' | 'predict' | 'chat' | 'ask';
  targetSelector: string;
  fallbackSelector?: string;
  summary: string;
  bullets: string[];
  techNote?: string;
}

export const ONBOARDING_STORAGE_KEY = 'krikbuzz:onboarding:v1';

export const ONBOARDING_STEPS: OnboardingStepConfig[] = [
  {
    id: 'welcome',
    stepNumber: 1,
    title: 'Welcome to Krikbuzz Live',
    badge: 'Step 1 of 5',
    route: '/',
    targetSelector: '[data-tour="home-dashboard"]',
    fallbackSelector: '[data-tour="main-navigation"]',
    summary:
      'Your cricket match centre, all in one place. Follow live matches, check scores, explore match details and stay connected throughout the game.',
    bullets: [
      'Explore live and recent matches on the homepage without signing in.',
      'Use the top bar to jump between Live Matches, Schedule, and Leaderboard.',
      'Sign up or sign in anytime as a fan to predict overs and join fan chat (admin controls are server-protected).',
    ],
    techNote: 'The next four steps walk through the live match centre, scorecard, predictions, and AI assistant.',
  },
  {
    id: 'live-match',
    stepNumber: 2,
    title: 'Follow Every Ball, Live',
    badge: 'Step 2 of 5',
    route: '/match/demo',
    mobileTab: 'feed',
    targetSelector: '[data-tour="live-scoreboard"]',
    summary:
      'Open a match to follow the score as the game progresses. The scoreboard, current over and ball feed keep you updated as new deliveries arrive.',
    bullets: [
      'Track total runs, wickets, overs (legal balls only), run rate, current batters, and bowler.',
      'Watch the LIVE badge and connection status to know when updates are streaming.',
      'Use Copy Score, Follow, or Wicket Alerts right from the match header.',
    ],
    techNote:
      'Behind the scenes, every delivery is stored with a sequence number and shared with connected fans through WebSocket. When a connection returns, the app requests events after the last received sequence to catch up.',
  },
  {
    id: 'commentary-scorecard',
    stepNumber: 3,
    title: 'Understand Every Moment',
    badge: 'Step 3 of 5',
    route: '/match/demo',
    mobileTab: 'feed',
    targetSelector: '[data-tour="live-commentary"]',
    summary:
      'Follow each delivery through the commentary feed and explore the detailed scorecard to understand how every player and team is performing.',
    bullets: [
      'Filter balls by 4s & 6s, Wickets, or Extras, or switch to Compact view and Latest.',
      'Open Live Scorecard, Overs, and Analytics for batting/bowling tables, partnerships, Manhattan, Worm, and Live Win Probability.',
      'The score is calculated from recorded deliveries — only legal deliveries count towards the over calculation.',
    ],
    techNote:
      'AI commentary adds a short explanation to each delivery. It is processed separately so that match updates do not have to wait for the commentary.',
  },
  {
    id: 'predictions',
    stepNumber: 4,
    title: 'Make Your Match Predictions',
    badge: 'Step 4 of 5',
    route: '/match/demo',
    mobileTab: 'predict',
    targetSelector: '[data-tour="predictions"]',
    summary:
      'Predict how many runs will be scored in the next over and see how your predictions compare with other fans.',
    bullets: [
      'Pick one of three buckets before an over starts: 0-5, 6-10, or 11+ runs.',
      'Earn 10 points for an exact match and 3 points for an adjacent bucket.',
      'One prediction per fan per over — predictions lock automatically when the over begins, and points update the live leaderboard.',
    ],
    techNote:
      'This tour never submits a prediction for you. If an over has already started, you will see its locked state.',
  },
  {
    id: 'fan-ai',
    stepNumber: 5,
    title: 'Stay Connected with AI & Fans',
    badge: 'Step 5 of 5',
    route: '/match/demo',
    mobileTab: 'ask',
    targetSelector: '[data-tour="ask-match"]',
    fallbackSelector: '[data-tour="fan-chat"]',
    summary:
      'Join the conversation, explore AI-powered match insights and ask questions about what is happening in the game.',
    bullets: [
      'Fan Chat shares messages in realtime with a 5 messages / 10 seconds limit and AI moderation to block abuse.',
      'Ask the Match answers questions like "Who is the top scorer?" using stored match data and refuses unsupported questions.',
      'AI commentary explains ball events from actual delivery data without controlling the official score.',
    ],
    techNote:
      "You're all set! Explore the match, follow every delivery, make predictions and enjoy the game with Krikbuzz Live.",
  },
];
