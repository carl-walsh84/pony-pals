import { test, expect, RIDER_KEY } from './fixtures';

test.describe('Adopting a pony', () => {
  test.beforeEach(async ({ game }) => {
    await game.seed({ pony: null, rider: null });   // a brand-new player
    await game.open();
  });

  test('a new player is asked to adopt a pony @mobile', async ({ game }) => {
    const { paddock } = game;
    await expect(paddock.adoptPanel()).toBeVisible();
    await expect(paddock.carePanel()).toBeHidden();
    await expect(paddock.title).toHaveText(/Lily.s Pony Pals/);
    await expect(paddock.bubble).toHaveText('Hello! Will you give me a name?');
  });

  test('the pony needs a name before it can be adopted', async ({ game }) => {
    await game.page.getByRole('button', { name: 'Adopt my pony!' }).click();
    await expect(game.paddock.adoptPanel()).toBeVisible();
    await expect(game.paddock.carePanel()).toBeHidden();
  });

  test('picking a breed shows a fact about it', async ({ game }) => {
    await game.page.locator('#breedPick').getByRole('button', { name: 'Shetland' }).click();
    await expect(game.page.locator('#breedFact')).toContainText('Shetlands come from islands off Scotland');
    await expect(game.page.locator('#breedPick').getByRole('button', { name: 'Shetland' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('adopting starts the game, then asks you to create a rider @mobile', async ({ game, page }) => {
    const { paddock } = game;
    await paddock.adopt('Twinkle', 'Shetland');

    await expect(paddock.title).toHaveText('Twinkle’s Paddock');
    await expect(page.locator('#age')).toHaveText('Shetland · brand new today!');
    await paddock.expectStats({ food: 80, fun: 80, energy: 80, clean: 80, hooves: 100 });
    expect(await paddock.coinCount()).toBe(20);

    // the rider designer opens a moment later
    const riderDialog = page.locator('#riderDlg');
    await expect(riderDialog).toBeHidden();
    await game.wait(1600);
    await expect(riderDialog).toBeVisible();

    await page.locator('#riderName').fill('Lily');
    await page.getByRole('button', { name: 'Save my rider' }).click();
    await expect(riderDialog).toBeHidden();
    await expect(paddock.bubble).toHaveText('Nice to meet you, Lily!');
    expect(await game.stored(RIDER_KEY)).toMatchObject({ name: 'Lily' });
  });
});
