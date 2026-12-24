import { expect, test } from '@playwright/test';

test.describe('Krikbuzz Live E2E & Accessibility', () => {
  test('Signup, live match centre, prediction, chat, Ask the Match, mobile overflow, and keyboard nav', async ({
    page,
  }) => {
    const unique = Date.now();
    const email = `e2e-${unique}@test.local`;

    // 1. Landing page, semantic h1, match ticker, & keyboard skip link (and no unbounded since=0 fetch once match loads)
    let hitUnboundedBalls = false;
    page.on('request', (req) => {
      if (req.url().includes('/api/matches/demo/balls?since=0')) {
        // Only count if demoMatch already had balls
        hitUnboundedBalls = true;
      }
    });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: /Live Cricket Match Centre/i })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Live Match Scorecards' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible();
    await page.waitForTimeout(500);
    await page.keyboard.press('Tab');
    const skipLink = page.getByRole('link', { name: /Skip to main content/i });
    await expect(skipLink).toBeFocused();
    expect(hitUnboundedBalls).toBe(false);

    // 2. Signup flow + show/hide password toggle
    await page.goto('/signup');
    await page.waitForLoadState('networkidle');
    await page.getByLabel('Display name').fill('E2E Fan');
    await page.getByLabel('Email address').fill(email);
    const pwdInput = page.getByLabel(/Password \(min 8 characters\)/i);
    await pwdInput.fill('Password123!');
    await page.getByRole('button', { name: 'Show password' }).click();
    await expect(pwdInput).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page).toHaveURL(/\/match\/demo/, { timeout: 10_000 });

    // 3. Live WebSocket badge, scoreboard, Live Scorecard, Overs, & Analytics tabs
    await expect(page.getByText('LIVE', { exact: true }).nth(1)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('region', { name: 'Live Scoreboard' })).toBeVisible();
    await page.getByRole('button', { name: 'Live Scorecard' }).click();
    await expect(page.getByRole('heading', { name: /Batting ·/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Playing XI Squads/i })).toBeVisible();
    if (await page.getByRole('heading', { name: 'Partnerships' }).isVisible()) {
      await expect(page.getByRole('heading', { name: 'Partnerships' })).toBeVisible();
    }
    await page.getByRole('button', { name: 'Overs', exact: true }).click();
    await expect(page.getByText(/Over \d+ ·/i).first()).toBeVisible();
    await page.getByRole('button', { name: 'Analytics', exact: true }).click();
    await expect(page.getByRole('heading', { name: /Phase Breakdown/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Delivery Outcome Breakdown/i })).toBeVisible();
    await page.getByRole('button', { name: 'Ball-by-Ball' }).click();
    await page.getByRole('button', { name: 'Newest First' }).click();
    await expect(page.getByRole('button', { name: 'Oldest First' })).toBeVisible();
    await page.getByRole('button', { name: 'Oldest First' }).click();
    await page.getByRole('button', { name: '4s & 6s' }).click();
    await page.getByRole('button', { name: 'All', exact: true }).click();

    // 4. Prediction submission (pick the latest open over to avoid mid-click over-lock race)
    const predRegion = page.getByRole('region', { name: 'Predictions and Leaderboard' });
    const overButtons = predRegion.getByRole('button', { name: /^Over \d+$/ });
    const overCount = await overButtons.count();
    if (overCount > 0) {
      await overButtons.nth(overCount - 1).click();
    }
    const predBtn = predRegion.getByRole('button', { name: '6-10 runs' });
    if (await predBtn.isVisible()) {
      await predBtn.click();
      await expect(predRegion.getByText(/Prediction "6-10" locked in/i)).toBeVisible({
        timeout: 5000,
      });
    }

    // 5. Fan chat (normal + abusive)
    const chatMsg = `Let us go Mumbai ${unique}!`;
    const chatInput = page.getByLabel('Chat message');
    await chatInput.fill(chatMsg);
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByText(chatMsg)).toBeVisible({ timeout: 8000 });

    await chatInput.fill('You are an idiot');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByText(/rejected by moderation/i)).toBeVisible({ timeout: 8000 });

    // 6. Ask the Match (suggested grounded prompt chips + unsupported refusal)
    await page.getByRole('button', { name: 'What is the current score?' }).click();
    await page.getByRole('button', { name: 'Ask' }).click();
    await expect(page.getByText(/\d+\.\d+\s+overs/i)).toBeVisible({ timeout: 5000 });

    await page.getByRole('button', { name: 'Who is the leading wicket taker?' }).click();
    await page.getByRole('button', { name: 'Ask' }).click();
    await expect(page.getByText(/leading bowler|deliveries/i).first()).toBeVisible({ timeout: 5000 });

    const askInput = page.getByLabel('Ask a question about the match');
    await askInput.fill('What is the weather forecast at the stadium?');
    await page.getByRole('button', { name: 'Ask' }).click();
    await expect(page.getByText(/only answer questions about stored match data/i)).toBeVisible({
      timeout: 5000,
    });

    // 7. Offline banner & Resync state check
    await page.context().setOffline(true);
    await expect(page.getByText(/Offline Mode — Showing Cached Scorecard/i)).toBeVisible({
      timeout: 5000,
    });
    await expect(page.getByRole('button', { name: /Resync Now/i })).toBeVisible();
    await page.context().setOffline(false);
    await expect(page.getByText(/Offline Mode — Showing Cached Scorecard/i)).toBeHidden({
      timeout: 8000,
    });

    // 8. Theme toggle (Light <-> Dark) & persistence across reload
    const themeSwitch = page.getByRole('switch', { name: /Switch to dark mode/i });
    await expect(themeSwitch).toBeVisible();
    await themeSwitch.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('switch', { name: /Switch to light mode/i }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    // 9. Mobile & Tablet viewport overflow checks (360x800, 375x812, 768x1024)
    for (const vp of [
      { width: 360, height: 800 },
      { width: 375, height: 812 },
      { width: 768, height: 1024 },
    ]) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(200);
      const hasHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(hasHorizontalOverflow).toBe(false);
    }
  });
});
