import { test, expect, makePony, TODAY, START, DAY, RIDER, RIDER_KEY } from './fixtures';

const streak = (days: number, lastDay: number, bales = 0) => ({ days, last: lastDay, best: days, bales });
// coins for a streak day: 10 on day 1, then 2 more each day, up to 30
const streakCoins = (days: number) => Math.min(30, 10 + 2 * (days - 1));

test.describe('Streaks', () => {
  test('looking after the pony on a new day adds to the streak and pays daily coins @mobile', async ({ game, page }) => {
    await game.seed({ pony: makePony({ coins: 100, streak: streak(4, TODAY - 1) }) });
    await game.open();
    await expect(page.locator('#streakCount')).toHaveText('★ 4 days in a row');
    await expect(page.locator('#streakTxt')).toContainText('Look after Sparkle today to keep your streak going!');

    await game.paddock.care('feed').click();

    expect(await game.paddock.coinCount()).toBe(100 + 5 + streakCoins(5));
    await expect(page.locator('#streakCount')).toHaveText('★ 5 days in a row');
    await expect(page.locator('#streakTxt')).toContainText('Done for today!');
    await game.wait(2_100);
    await expect(game.paddock.bubble).toHaveText(`5 days in a row! +${streakCoins(5)} coins`);
    expect((await game.savedPony()).streak).toEqual(streak(5, TODAY));
  });

  test('the streak only counts once a day', async ({ game }) => {
    await game.seed({ pony: makePony({ coins: 100, streak: streak(4, TODAY - 1) }) });
    await game.open();

    await game.paddock.care('feed').click();
    await game.paddock.care('brush').click();

    expect(await game.paddock.coinCount()).toBe(100 + 5 + streakCoins(5) + 5);
    expect((await game.savedPony()).streak.days).toBe(5);
  });

  test('missing a day starts the streak again', async ({ game, page }) => {
    await game.seed({ pony: makePony({ coins: 100, streak: streak(4, TODAY - 2) }) });
    await game.open();
    await expect(page.locator('#streakCount')).toHaveText('No streak yet');

    await game.paddock.care('feed').click();

    expect(await game.paddock.coinCount()).toBe(100 + 5 + streakCoins(1));
    await expect(page.locator('#streakCount')).toHaveText('★ 1 day');
    await game.wait(2_100);
    await expect(game.paddock.bubble).toHaveText('Day 1 of your streak! +10 coins');
    await game.wait(3_600);
    await expect(game.paddock.bubble).toHaveText('You missed a day, so your streak starts again.');
  });

  test('a hay bale saves the streak when you miss a day', async ({ game, page }) => {
    await game.seed({ pony: makePony({ streak: streak(6, TODAY - 2, 1), owned: ['stable-rusty', 'saddle-mint'] }), rider: { ...RIDER, outfits: ['outfit-stars'] } });   // already won the 3- and 5-day prizes
    await game.open();
    await expect(page.locator('#streakCount'), 'the hay bale keeps it alive').toHaveText('★ 6 days in a row');

    await game.paddock.care('feed').click();

    // day 7: the hay bale is used up, but day 7 earns a new one (and the 7-day prize)
    const saved = await game.savedPony();
    expect(saved.streak).toEqual(streak(7, TODAY, 1));
    expect(saved.owned).toContain('bunny');
    const news = [];
    for (let i = 0; i < 4; i++) { await game.wait(i ? 3_600 : 2_100); news.push(await game.paddock.bubble.textContent()); }
    expect(news).toEqual([
      `7 days in a row! +${streakCoins(7)} coins`,
      'Phew! A hay bale saved your streak.',
      'You earned a hay bale! It saves your streak if you miss a day.',
      'You won a new friend: Clover the bunny! Find them under Friends.',
    ]);
  });

  test('streak prizes can\'t be bought, only won', async ({ game }) => {
    await game.seed({ pony: makePony({ coins: 1000, streak: streak(2, TODAY - 1) }) });
    await game.open();
    await game.paddock.openShopTab('Saddles');
    const mint = game.paddock.shopItem('Mint candy saddle');
    await expect(mint).toContainText('Win it with a 3-day streak');
    await expect(mint.getByRole('button', { name: 'Streak prize' })).toBeDisabled();
    await expect(mint.getByRole('button', { name: 'Try' }), 'you can still try it on').toBeVisible();

    await game.paddock.care('feed').click();   // day 3!

    await expect(mint).toContainText('Yours!');
    await mint.getByRole('button', { name: 'Put on' }).click();
    expect(await game.savedPony()).toMatchObject({ saddle: 'saddle-mint' });
    expect(await game.paddock.coinCount(), 'it was free').toBe(1000 + 5 + streakCoins(3));
  });

  test('daily coins stop going up at 30', async ({ game }) => {
    await game.seed({ pony: makePony({ coins: 0, streak: streak(40, TODAY - 1) }) });
    await game.open();

    await game.paddock.care('feed').click();

    expect(await game.paddock.coinCount()).toBe(5 + 30);
  });
});

test.describe('Streak prizes', () => {
  test('the shop says which streak wins each prize saddle', async ({ game }) => {
    await game.seed();
    await game.open();
    await game.paddock.openShopTab('Saddles');

    for (const [name, days] of [['Mint candy saddle', 3], ['Sunset saddle', 10], ['Unicorn dream saddle', 21], ["Champion's saddle", 30]] as const) {
      await expect(game.paddock.shopItem(name)).toContainText(`Win it with a ${days}-day streak`);
    }
  });

  test('a 5-day streak wins a sparkly jacket for the rider @mobile', async ({ game, page }) => {
    await game.seed({ pony: makePony({ streak: streak(4, TODAY - 1), owned: ['stable-rusty', 'saddle-mint'] }) });
    await game.open();

    await game.paddock.care('feed').click();

    expect(await game.stored(RIDER_KEY)).toMatchObject({ name: 'Lily', outfits: ['outfit-stars'] });
    await page.getByRole('button', { name: 'Edit rider' }).click();
    const outfits = page.locator('#rOutfit');
    await expect(outfits.getByRole('button', { name: 'Rainbow jumper · 14-day streak' })).toBeDisabled();
    await outfits.getByRole('button', { name: 'Sparkly star jacket' }).click();
    await expect(page.locator('#riderPrev path[fill="#ffd23f"]'), 'four gold stars on the jacket').toHaveCount(4);
    await page.getByRole('button', { name: 'Save my rider' }).click();

    expect(await game.stored(RIDER_KEY)).toMatchObject({ outfit: 'outfit-stars' });
  });

  test('picking a jacket colour takes the special outfit off', async ({ game, page }) => {
    await game.seed({ rider: { ...RIDER, outfits: ['outfit-stars'], outfit: 'outfit-stars' } });
    await game.open();
    await page.getByRole('button', { name: 'Edit rider' }).click();
    await expect(page.locator('#rOutfit').getByRole('button', { name: 'Sparkly star jacket' })).toHaveAttribute('aria-pressed', 'true');

    await page.locator('#rTop button').first().click();

    await expect(page.locator('#rOutfit').getByRole('button', { name: 'None' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#riderPrev path[fill="#ffd23f"]')).toHaveCount(0);
  });

  test('a 7-day streak wins Clover the bunny, a friend hearts can\'t unlock', async ({ game, page }) => {
    await game.seed({ pony: makePony({ hearts: 100, streak: streak(6, TODAY - 1), owned: ['stable-rusty', 'saddle-mint'] }), rider: { ...RIDER, outfits: ['outfit-stars'] } });
    await game.open();
    const list = page.locator('#flist');
    await expect(list.getByRole('button', { name: /7-day streak/ }), 'even with 100 hearts').toBeDisabled();
    await expect(list.getByRole('button', { name: /25-day streak/ })).toBeDisabled();

    await game.paddock.care('feed').click();
    await list.getByRole('button', { name: /Clover/ }).click();

    await expect(game.paddock.scene).toHaveAttribute('data-friend', 'bunny');
    await expect(page.locator('#friendSpot .friend.bunny')).toBeVisible();
    await expect(list.getByRole('button', { name: /25-day streak/ }), 'Prickles is still to win').toBeDisabled();
  });

  test('a 30-day streak wins the matching champion\'s saddle and show jacket', async ({ game }) => {
    await game.seed({ pony: makePony({ streak: streak(29, TODAY - 1) }) });
    await game.open();

    await game.paddock.care('feed').click();

    expect((await game.savedPony()).owned).toEqual(expect.arrayContaining(['saddle-mint', 'bunny', 'saddle-sunset', 'saddle-unicorn', 'hedgehog', 'saddle-champ']));
    expect((await game.stored(RIDER_KEY)).outfits).toEqual(['outfit-stars', 'outfit-rainbow', 'outfit-champ']);
  });
});

test.describe('The pony sitter', () => {
  test('booking a sitter costs 8 coins a day', async ({ game, page }) => {
    await game.seed({ pony: makePony({ coins: 100 }) });
    await game.open();

    await page.getByRole('button', { name: 'Book a pony sitter' }).click();
    const dialog = page.locator('#sitterDlg');
    await dialog.getByLabel('How many days will you be away?').selectOption('3');
    await expect(dialog).toContainText('3 days costs 24 coins.');
    await dialog.getByRole('button', { name: 'Book the sitter' }).click();

    expect(await game.paddock.coinCount()).toBe(76);
    await expect(page.locator('#sitterTxt')).toContainText('A pony sitter is looking after Sparkle until Wednesday 9 December');
    const { sitter } = await game.savedPony();
    expect(sitter.until).toBe(Date.parse('2026-12-09T23:59:59.999Z'));
  });

  test('you can\'t book more days than you can afford', async ({ game, page }) => {
    await game.seed({ pony: makePony({ coins: 20 }) });
    await game.open();

    await page.getByRole('button', { name: 'Book a pony sitter' }).click();
    await page.getByLabel('How many days will you be away?').selectOption('5');

    await expect(page.locator('#sitterDlg').getByRole('button', { name: 'Need 20 more coins' })).toBeDisabled();
  });

  test('days the sitter was there don\'t break the streak', async ({ game, page }) => {
    const sitter = { from: START.getTime() - 4 * DAY, until: START.getTime() - DAY };
    await game.seed({ pony: makePony({ streak: streak(5, TODAY - 4), sitter, last: START.getTime() - 4 * DAY }) });
    await game.open();
    await expect(page.locator('#streakCount')).toHaveText('★ 5 days in a row');

    await game.paddock.care('feed').click();

    expect((await game.savedPony()).streak.days).toBe(6);
  });
});
