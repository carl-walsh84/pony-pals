import { test, expect, makePony } from './fixtures';

test.describe('The shop', () => {
  test('buying a saddle spends coins and puts it on the pony', async ({ game }) => {
    await game.seed({ pony: makePony({ coins: 100 }) });
    await game.open();
    const { paddock } = game;
    await paddock.openShopTab('Saddles');
    const saddle = paddock.shopItem('Simple saddle');
    await expect(saddle).toContainText('30 coins');

    await saddle.getByRole('button', { name: 'Buy' }).click();

    expect(await paddock.coinCount()).toBe(70);
    await expect(saddle).toContainText('In use');
    await expect(saddle.getByRole('button', { name: 'Take off' })).toBeVisible();
    expect(await game.savedPony()).toMatchObject({ saddle: 'saddle-plain', owned: expect.arrayContaining(['saddle-plain']) });
  });

  test('shop cards show fancy points and ability points', async ({ game }) => {
    await game.seed();
    await game.open();
    await game.paddock.openShopTab('Saddles');

    const royal = game.paddock.shopItem('Royal gold saddle');
    await expect(royal).toContainText('★ +8 fancy');
    await expect(royal.locator('.ab-jump')).toHaveText('Jump +4');

    await game.paddock.openShopTab('Hats & bows');
    await expect(game.paddock.shopItem('Sparkly tiara').locator('.ab-luck')).toHaveText('Luck +3');
  });

  test('you can\'t buy what you can\'t afford', async ({ game }) => {
    await game.seed({ pony: makePony({ coins: 10 }) });
    await game.open();
    await game.paddock.openShopTab('Saddles');

    await expect(game.paddock.shopItem('Royal gold saddle').getByRole('button', { name: 'Need 240' })).toBeDisabled();
  });

  test('Try shows a preview for a few seconds without buying', async ({ game }) => {
    await game.seed({ pony: makePony({ coins: 100 }) });
    await game.open();
    const { paddock } = game;
    await paddock.openShopTab('Saddles');

    await paddock.shopItem('Pretty pink saddle').getByRole('button', { name: 'Try' }).click();

    await expect(paddock.previewBadge).toBeVisible();
    await expect(paddock.shopItem('Pretty pink saddle').getByRole('button', { name: 'Stop' })).toBeVisible();
    await game.wait(8_100);   // PREVIEW_SECONDS = 8
    await expect(paddock.previewBadge).toBeHidden();
    expect(await paddock.coinCount()).toBe(100);
    expect(await game.savedPony()).not.toHaveProperty('saddle', 'saddle-pink');
  });

  test('shovels can be bought but have no Try button (you can\'t see them on the pony)', async ({ game }) => {
    await game.seed({ pony: makePony({ coins: 100 }) });
    await game.open();
    await game.paddock.openShopTab('Tools');

    const shovel = game.paddock.shopItem('Big shovel');
    await expect(shovel.getByRole('button', { name: 'Try' })).toHaveCount(0);
    await expect(shovel.locator('.ab-scoop')).toHaveText('Scoop +2');
    await shovel.getByRole('button', { name: 'Buy' }).click();
    await expect(shovel).toContainText('In use');
  });

  test('the best stable is the Royal pony palace', async ({ game }) => {
    await game.seed({ pony: makePony({ coins: 1000 }) });
    await game.open();
    await game.paddock.openShopTab('Stables');

    const names = await game.page.locator('#items .item b').allTextContents();
    expect(names.at(-1)).toBe('Royal pony palace');
    const palace = game.paddock.shopItem('Royal pony palace');
    await expect(palace).toContainText('800 coins');
    await expect(palace).toContainText('Rests 2.5 times as fast');
  });
});
