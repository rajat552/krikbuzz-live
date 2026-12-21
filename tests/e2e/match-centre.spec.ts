import { expect, test } from '@playwright/test';

test.describe('Krikbuzz Live E2E & Accessibility', () => {
  test('Signup, live match centre, prediction, chat, Ask the Match, mobile overflow, and keyboard nav', async ({
    page,
  }) => {
    const unique = Date.now();
    const email = `e2e-${unique}@test.local`;

    // 1. Landing page & keyboard skip link
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Every delivery/i })).toBeVisible();
    await page.keyboard.press('Tab');
    const skipLink = page.getByRole('link', { name: /Skip to main content/i });
    await expect(skipLink).toBeFocused();

    // 2. Signup flow
    await page.goto('/signup');
    await page.waitForLoadState('networkidle');
    await page.getByLabel('Display name').fill('E2E Fan');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel(/Password/i).fill('Password123!');
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page).toHaveURL(/\/match\/demo/, { timeout: 10_000 });

    // 3. Live WebSocket badge & scoreboard
    await expect(page.getByText('LIVE', { exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('region', { name: 'Live Scoreboard' })).toBeVisible();

    // 4. Prediction submission
    const predBtn = page.getByRole('button', { name: '6-10 runs' });
    if (await predBtn.isVisible()) {
      await predBtn.click();
      await expect(page.getByText(/Prediction "6-10" locked in/i)).toBeVisible({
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

    // 6. Ask the Match (supported + unsupported)
    const askInput = page.getByLabel('Ask a question about the match');
    await askInput.fill('What is the current score?');
    await page.getByRole('button', { name: 'Ask' }).click();
    await expect(page.getByText(/overs/i)).toBeVisible({ timeout: 5000 });

    await askInput.fill('What is the weather forecast at the stadium?');
    await page.getByRole('button', { name: 'Ask' }).click();
    await expect(page.getByText(/only answer questions about stored match data/i)).toBeVisible({
      timeout: 5000,
    });

    // 7. Mobile viewport overflow check (375x812)
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(300);
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasHorizontalOverflow).toBe(false);
  });
});
