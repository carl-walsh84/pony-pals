import { test, expect, makePony, START, DAY, poo } from './fixtures';

const awayFor = (days: number, extra: Record<string, unknown> = {}) =>
  makePony({ last: START.getTime() - days * DAY, ...extra });

test.describe('Coming back after being away', () => {
  test('after a day away, a normal welcome', async ({ game }) => {
    await game.seed({ pony: awayFor(1) });
    await game.open();

    await expect(game.paddock.bubble).toHaveText('Welcome back! Sparkle missed you!');
  });

  test('after two days, the pony missed you very much', async ({ game }) => {
    await game.seed({ pony: awayFor(2.5) });
    await game.open();

    await expect(game.paddock.bubble).toHaveText('Sparkle missed you so, so much! Please don\'t stay away that long again.');
  });

  test('after four days, the pony sulks', async ({ game }) => {
    await game.seed({ pony: awayFor(5, { fun: 90 }) });
    await game.open();

    await expect(game.paddock.bubble).toHaveText('Sparkle is sulking. You were away for 5 days! Give Sparkle lots of love.');
    expect(await game.paddock.statValue('fun')).toBeLessThanOrEqual(5);
  });

  test('with a pony sitter, even a long time away is fine', async ({ game }) => {
    const sitter = { from: START.getTime() - 10 * DAY, until: START.getTime() - DAY / 2 };
    await game.seed({ pony: awayFor(10, { sitter, poos: [poo(110), poo(480)] }) });
    await game.open();

    await expect(game.paddock.carePanel()).toBeVisible();
    await expect(game.paddock.bubble).toHaveText('Welcome back! The pony sitter took great care of Sparkle.');
    for (const bar of ['food', 'fun', 'energy', 'clean'] as const) expect(await game.paddock.statValue(bar)).toBeGreaterThanOrEqual(69);
    await expect(game.paddock.poos).toHaveCount(0);
  });
});

test.describe('Running away', () => {
  test('after a week away the pony runs away to the rescue @mobile', async ({ game, page }) => {
    await game.seed({ pony: awayFor(8) });
    await game.open();

    await expect(page.locator('#rescueTitle')).toHaveText('Sparkle ran away!');
    await expect(page.locator('#rescueWhy')).toContainText('You were away for 8 days');
    await expect(page.locator('#rescueWhy')).toContainText('safe at Meadowbrook Pony Rescue');
    await expect(game.paddock.carePanel()).toBeHidden();
    await expect(page.locator('#pony')).toBeHidden();
    await expect(game.paddock.bubble).toHaveText('The gate is open... Sparkle has gone!');
    expect((await game.savedPony()).runaway).toMatchObject({ days: 8, trust: 0 });
  });

  test('visiting three days in a row brings the pony home, with everything kept', async ({ game, page }) => {
    const owned = ['stable-rusty', 'stable-barn', 'saddle-royal'];
    await game.seed({ pony: awayFor(8, { owned, stable: 'stable-barn', saddle: 'saddle-royal' }) });
    await game.open();
    const visit = page.locator('#rescueVisit'), trust = page.locator('#rescueTrust');
    await expect(trust).toHaveText('♡♡♡');

    await visit.click();
    await expect(page.locator('#rescueNote')).toHaveText('Sparkle sniffed your hand, then trotted off. Come back tomorrow!');
    await expect(trust).toHaveText('♥♡♡');
    await expect(visit).toBeDisabled();
    await expect(visit).toHaveText('Come back tomorrow!');

    await game.skipAhead(DAY);
    await expect(visit).toBeEnabled();
    await visit.click();
    await expect(trust).toHaveText('♥♥♡');

    await game.skipAhead(DAY);
    await visit.click();

    await expect(game.paddock.carePanel()).toBeVisible();
    await expect(page.locator('#rescue')).toBeHidden();
    await expect(page.locator('#pony')).toBeVisible();
    await expect(game.paddock.bubble).toHaveText('Sparkle is HOME! Please look after Sparkle every day.');
    const saved = await game.savedPony();
    expect(saved.runaway).toBeUndefined();
    expect(saved).toMatchObject({ owned: expect.arrayContaining(owned), stable: 'stable-barn', saddle: 'saddle-royal' });
    expect(saved.owned, 'three visits in a row is a 3-day streak, too').toContain('saddle-mint');
  });

  test('missing a day at the rescue means starting again', async ({ game, page }) => {
    await game.seed({ pony: awayFor(8) });
    await game.open();
    const trust = page.locator('#rescueTrust');

    await page.locator('#rescueVisit').click();
    await expect(trust).toHaveText('♥♡♡');
    await game.skipAhead(2 * DAY);
    await expect(trust).toHaveText('♡♡♡');

    await page.locator('#rescueVisit').click();
    await expect(page.locator('#rescueNote')).toHaveText('You missed a day, so Sparkle was shy again. Sparkle sniffed your hand, then trotted off. Come back tomorrow!');
    await expect(trust).toHaveText('♥♡♡');
  });

  test('the pony is still at the rescue after reloading', async ({ game, page }) => {
    await game.seed({ pony: awayFor(8) });
    await game.open();
    await page.locator('#rescueVisit').click();

    await page.reload();

    await expect(page.locator('#rescueTitle')).toHaveText('Sparkle ran away!');
    await expect(page.locator('#rescueTrust')).toHaveText('♥♡♡');
  });
});

test('the empty paddock still shows your own stable and decorations, not everything in the shop', async ({ game, page }) => {
  await game.seed({ pony: makePony({ last: START.getTime() - 8 * DAY, owned: ['stable-rusty', 'stable-barn', 'decor-flowers'], stable: 'stable-barn', decor: ['decor-flowers'] }) });
  await game.open();

  await expect(page.locator('#rescueTitle')).toHaveText('Sparkle ran away!');
  await expect(page.locator('#scene [data-item="stable-barn"]')).toBeVisible();
  await expect(page.locator('#scene [data-item="decor-flowers"]')).toBeVisible();
  await expect(page.locator('#scene [data-item="stable-royal"]')).toBeHidden();
  await expect(page.locator('#scene [data-item="decor-rainbow"]')).toBeHidden();
});

test('a pony saved before running away existed doesn\'t run away the first time the new game opens', async ({ game, page }) => {
  const oldSave = makePony({ last: START.getTime() - 20 * DAY });
  delete (oldSave as Record<string, unknown>).streak;   // saves from before streaks have no streak at all
  await game.seed({ pony: oldSave });
  await game.open();

  await expect(game.paddock.carePanel()).toBeVisible();
  await expect(page.locator('#rescue')).toBeHidden();
  await expect(page.locator('#streakCount')).toHaveText('No streak yet');
  expect((await game.savedPony()).streak, 'from now on the new rules apply').toMatchObject({ days: 0 });
});
