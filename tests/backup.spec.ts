import { test, expect, makePony, RIDER, RIDER_KEY, type Game } from './fixtures';

const sparkle = () => makePony({ name: 'Sparkle', coins: 345, hearts: 12, owned: ['stable-rusty', 'saddle-pink'], saddle: 'saddle-pink' });
const jumpBoard = [{ id: 1, name: 'Sparkle', rider: 'Lily', pts: 120, date: '12/6/2026' }];

async function backupCodeFrom(game: Game) {
  await game.page.getByRole('button', { name: 'Backup', exact: true }).click();
  const box = game.page.getByRole('textbox', { name: 'Your backup code' });
  await expect(box).toHaveValue(/^PONYPALS1-/);
  return box.inputValue();
}

async function restore(game: Game, code: string) {
  const dialog = game.page.locator('#backupDlg');
  if (!(await dialog.isVisible())) await game.page.getByRole('button', { name: 'Use a backup code' }).click();
  await game.page.getByRole('textbox', { name: 'Paste your backup code' }).fill(code);
  await dialog.getByRole('button', { name: /Bring my pony back|Yes, bring back/ }).click();
}

test.describe('Backup codes', () => {
  test('a backup code brings the pony, rider and scores to another phone @mobile', async ({ game, otherPhone }) => {
    await game.seed({ pony: sparkle(), storage: { 'pony-pals-jump': jumpBoard } });
    await game.open();
    await expect(game.page.locator('#backupWho')).toBeHidden();
    const code = await backupCodeFrom(game);
    await expect(game.page.locator('#backupWho')).toHaveText(/^This code has Sparkle/);

    // the other phone has never played
    await otherPhone.seed({ pony: null, rider: null });
    await otherPhone.open();
    await expect(otherPhone.paddock.adoptPanel()).toBeVisible();

    await restore(otherPhone, code);

    await expect(otherPhone.paddock.title).toHaveText('Sparkle’s Paddock');
    await expect(otherPhone.paddock.bubble).toHaveText('Welcome back! Sparkle missed you!');
    expect(await otherPhone.paddock.coinCount()).toBe(345);
    expect(await otherPhone.savedPony()).toMatchObject({ name: 'Sparkle', hearts: 12, saddle: 'saddle-pink' });
    expect(await otherPhone.stored(RIDER_KEY)).toEqual(RIDER);
    expect(await otherPhone.stored('pony-pals-jump')).toEqual(jumpBoard);
  });

  test('a code that got split over lines by a messaging app still works', async ({ game, otherPhone }) => {
    await game.seed({ pony: sparkle() });
    await game.open();
    const code = await backupCodeFrom(game);
    const mangled = '  ' + code.match(/.{1,40}/g)!.join('\n') + '\n';

    await otherPhone.seed({ pony: null });
    await otherPhone.open();
    await restore(otherPhone, mangled);

    await expect(otherPhone.paddock.title).toHaveText('Sparkle’s Paddock');
  });

  test('a half-copied or made-up code is turned away, and nothing changes', async ({ game }) => {
    await game.seed({ pony: null });
    await game.open();
    const message = game.page.locator('#backupMsg');

    for (const bad of ['hello', 'PONYPALS1-abc', 'PONYPALS1-' + btoa('{"data":{}}')]) {
      await restore(game, bad);
      await expect(message).toHaveText('That code doesn\'t look right. Check you copied all of it.');
    }
    expect(await game.savedPony()).toBeNull();
  });

  test('restoring over a pony you already have asks first', async ({ game, otherPhone }) => {
    await game.seed({ pony: sparkle() });
    await game.open();
    const code = await backupCodeFrom(game);

    await otherPhone.seed({ pony: makePony({ name: 'Biscuit' }) });
    await otherPhone.open();
    await otherPhone.page.getByRole('button', { name: 'Backup', exact: true }).click();
    await otherPhone.page.getByRole('button', { name: 'Got a code from another phone? Use it here' }).click();

    await restore(otherPhone, code);
    await expect(otherPhone.page.locator('#backupMsg')).toHaveText('This swaps Biscuit for Sparkle from the code.');
    expect(await otherPhone.savedPony()).toMatchObject({ name: 'Biscuit' });

    await otherPhone.page.getByRole('button', { name: 'Yes, bring back Sparkle' }).click();
    await expect(otherPhone.paddock.title).toHaveText('Sparkle’s Paddock');
  });

  test('Copy puts the code on the clipboard', async ({ game, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'clipboard permissions are Chromium-only');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await game.seed({ pony: sparkle() });
    await game.open();
    const code = await backupCodeFrom(game);

    await game.page.getByRole('button', { name: 'Copy code' }).click();

    await expect(game.page.locator('#backupMsg')).toHaveText('Copied! Now paste it somewhere safe.');
    expect(await game.page.evaluate(() => navigator.clipboard.readText())).toBe(code);
  });
});
