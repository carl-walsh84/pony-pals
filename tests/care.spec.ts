import { test, expect, makePony } from './fixtures';

test.describe('Looking after the pony', () => {
  test('feeding fills the tummy and earns a heart and coins @mobile', async ({ game }) => {
    await game.seed({ pony: makePony({ food: 50, fun: 50, coins: 100, hearts: 3 }) });
    await game.open();
    const { paddock } = game;

    await paddock.care('feed').click();

    await paddock.expectStats({ food: 80, fun: 53 });
    expect(await paddock.coinCount()).toBe(105);
    await expect(paddock.hearts).toHaveText('♥ 4 friendship hearts');
    await expect(paddock.bubble).toHaveText('Lily brings Sparkle an apple...');
  });

  test('a full pony won\'t eat, and nothing is earned', async ({ game }) => {
    await game.seed({ pony: makePony({ food: 97, coins: 100 }) });
    await game.open();

    await game.paddock.care('feed').click();

    await expect(game.paddock.bubble).toHaveText('Sparkle is full! Maybe later.');
    await game.paddock.expectStats({ food: 97 });
    expect(await game.paddock.coinCount()).toBe(100);
  });

  test('playing is fun but tiring, muddy and makes the pony hungry', async ({ game }) => {
    await game.seed({ pony: makePony({ food: 50, fun: 50, energy: 80, clean: 50, hooves: 90 }) });
    await game.open();

    await game.paddock.care('play').click();

    await game.paddock.expectStats({ fun: 75, energy: 68, clean: 40, food: 45, hooves: 89 });
  });

  test('a tired pony is too tired to play', async ({ game }) => {
    await game.seed({ pony: makePony({ energy: 10, fun: 50 }) });
    await game.open();

    await game.paddock.care('play').click();

    await expect(game.paddock.bubble).toHaveText('Sparkle is too tired to play. Maybe a nap?');
    await game.paddock.expectStats({ fun: 50, energy: 10 });
  });

  test('brushing makes the pony clean', async ({ game }) => {
    await game.seed({ pony: makePony({ clean: 50, fun: 50 }) });
    await game.open();

    await game.paddock.care('brush').click();

    await game.paddock.expectStats({ clean: 85, fun: 55 });
  });

  test('the bars go down as time passes', async ({ game }) => {
    await game.seed({ pony: makePony({ food: 50, fun: 50, energy: 80, clean: 50 }) });
    await game.open();

    await game.skipAhead(10 * 60_000);   // ten minutes

    // DROP_PER_MINUTE: food 1.2, fun 1.0, energy 0.7, clean 0.6
    await game.paddock.expectStats({ food: 38, fun: 40, energy: 73, clean: 44 });
  });

  test('a friend in the paddock keeps Happy from dropping as fast', async ({ game }) => {
    await game.seed({ pony: makePony({ fun: 50, hearts: 30, friend: 'dog' }) });
    await game.open();

    await game.skipAhead(10 * 60_000);

    // FRIEND_HAPPY_SLOWDOWN 0.6: Happy drops 6 instead of 10
    await game.paddock.expectStats({ fun: 44 });
  });

  test('the pony is saved, and is still there after a reload', async ({ game, page }) => {
    await game.seed({ pony: makePony({ food: 50 }) });
    await game.open();

    await game.paddock.care('feed').click();
    await game.paddock.expectStats({ food: 80 });
    const saved = await game.savedPony();
    expect(saved.name).toBe('Sparkle');
    expect(saved.food, 'stats are saved unrounded, and keep slowly dropping').toBeCloseTo(80, 0);

    await page.reload();

    await expect(game.paddock.title).toHaveText('Sparkle’s Paddock');
    await expect(game.paddock.bubble).toHaveText('Welcome back! Sparkle missed you!');
    await game.paddock.expectStats({ food: 80 });
  });

  test.describe('Sleeping', () => {
    test('sleep turns the paddock to night and the care buttons off', async ({ game }) => {
      await game.seed({ pony: makePony({ energy: 60 }) });
      await game.open();
      const { paddock } = game;

      await paddock.care('sleep').click();

      await expect(paddock.scene).toHaveClass(/\bnight\b/);
      await expect(paddock.care('sleep')).toHaveText('Wake up');
      await expect(game.page.locator('#zzz')).toBeVisible();
      for (const action of ['feed', 'play', 'brush', 'mint'] as const) await expect(paddock.care(action)).toBeDisabled();
    });

    test('energy comes back while sleeping, and the pony wakes up by itself when rested', async ({ game }) => {
      await game.seed({ pony: makePony({ energy: 60, asleep: true }) });
      await game.open();
      const { paddock } = game;

      await game.skipAhead(5 * 60_000);
      await paddock.expectStats({ energy: 80 });   // 4 a minute in the rusty shed
      await expect(paddock.scene).toHaveClass(/\bnight\b/);

      await game.skipAhead(5 * 60_000);
      await expect(paddock.scene).not.toHaveClass(/\bnight\b/);
      await expect(paddock.care('sleep')).toHaveText('Sleep');
      await expect(paddock.bubble).toHaveText('Sparkle woke up feeling fresh!');
    });

    test('a nicer stable makes the pony rest faster', async ({ game }) => {
      await game.seed({ pony: makePony({ energy: 40, asleep: true, owned: ['stable-rusty', 'stable-barn'], stable: 'stable-barn' }) });
      await game.open();

      await game.skipAhead(5 * 60_000);

      await game.paddock.expectStats({ energy: 70 });   // the barn rests 1.5x as fast
    });
  });

  test.describe('Mint treat', () => {
    test('gives a big energy boost, then has to recharge', async ({ game }) => {
      await game.seed({ pony: makePony({ energy: 30, fun: 50 }) });
      await game.open();
      const { paddock } = game;

      await paddock.care('mint').click();

      await paddock.expectStats({ energy: 70, fun: 55 });
      await expect(paddock.care('mint')).toBeDisabled();
      await expect(paddock.care('mint')).toContainText('Next mint');
      await expect(paddock.care('mint')).toContainText('in 3h 0m');
    });

    test('is ready again after three hours', async ({ game }) => {
      await game.seed({ pony: makePony({ lastMint: Date.parse('2026-12-06T09:00:00Z') }) });   // an hour ago
      await game.open();
      const { paddock } = game;
      await expect(paddock.care('mint')).toContainText('in 2h 0m');

      await game.skipAhead(2 * 60 * 60_000);

      await expect(paddock.care('mint')).toBeEnabled();
      await expect(paddock.care('mint')).toHaveText('Mint treat');
    });
  });
});
