import { test, expect, makePony } from './fixtures';

const withDog = (extra: Record<string, unknown> = {}) => makePony({ hearts: 30, friend: 'dog', ...extra });

test.describe('Friends', () => {
  test('friends unlock with friendship hearts', async ({ game, page }) => {
    await game.seed({ pony: makePony({ hearts: 12 }) });
    await game.open();

    const list = page.locator('#flist');
    await expect(list.getByRole('button', { name: /Whiskers/ })).toBeEnabled();
    await expect(list.getByRole('button', { name: /25 hearts/ })).toBeDisabled();
  });

  test('the donkey is bigger than the other friends', async ({ game, page }) => {
    await game.seed({ pony: makePony({ hearts: 50, friend: 'donkey' }) });
    await game.open();

    await expect(page.locator('#friendSpot .friend.donkey')).toHaveAttribute('transform', 'scale(1.35)');
    await expect(page.locator('#friendSpot .friend.dog')).toHaveAttribute('transform', 'scale(1)');
  });

  test.describe('The dog', () => {
    test('tapping the dog makes it stick its tongue out for a bit', async ({ game }) => {
      await game.seed({ pony: withDog() });
      await game.open();
      const { paddock } = game;

      await paddock.friend.click({ force: true });   // its CSS wiggle runs on real time, so it's never 'stable'

      await expect(paddock.friend).toHaveClass(/tongue-out/);
      await expect(paddock.bubble).toHaveText(/^Biscuit: "/);
      await game.wait(2_600);   // TONGUE_SECONDS = 2.5
      await expect(paddock.friend).not.toHaveClass(/tongue-out/);
    });

    test('tapping the dog can give a sleeping pony a fright, then it drifts back to sleep', async ({ game, page }) => {
      await game.seed({ pony: withDog({ asleep: true, energy: 30 }) });
      await game.open();
      await game.forceRandom(0.1);   // under DOG_WAKES_PONY_CHANCE (0.25); fright lasts 3 + 0.1 * 2 = 3.2s
      const { paddock } = game;

      await paddock.friend.click({ force: true });   // its CSS wiggle runs on real time, so it's never 'stable'

      await expect(page.locator('#shock')).toBeVisible();
      await expect(page.locator('#zzz')).toBeHidden();
      await expect(paddock.bubble).toHaveText('WOOF! Biscuit gave Sparkle a fright!');
      await expect(paddock.scene, 'it stays night').toHaveClass(/\bnight\b/);

      await game.wait(3_300);

      await expect(page.locator('#shock')).toBeHidden();
      await expect(page.locator('#zzz')).toBeVisible();
      await expect(paddock.bubble).toHaveText('Sparkle yawns and drifts back to sleep...');
      expect(await game.savedPony()).toMatchObject({ asleep: true });
    });

    test('most of the time the sleeping pony doesn\'t even notice', async ({ game, page }) => {
      await game.seed({ pony: withDog({ asleep: true, energy: 30 }) });
      await game.open();
      await game.forceRandom(0.9);

      await game.paddock.friend.click({ force: true });   // its CSS wiggle runs on real time, so it's never 'stable'

      await expect(page.locator('#shock')).toBeHidden();
      await expect(page.locator('#zzz')).toBeVisible();
    });

    test('double-click to pick the dog up, carry it, and double-click to let go', async ({ game, page }) => {
      await game.seed({ pony: withDog() });
      await game.open();
      const { paddock } = game;
      await game.forceRandom(0);   // always the first line: "I believe I can fly!"

      await paddock.friend.dblclick({ force: true });
      await expect(paddock.scene).toHaveClass(/carrying/);
      await expect(paddock.bubble).toHaveText('Biscuit: "I believe I can fly!"');

      // carry it up into the sky on the left
      const box = (await paddock.scene.boundingBox())!;
      const sky = { x: box.x + box.width * 0.2, y: box.y + box.height * 0.3 };
      await page.mouse.move(sky.x, sky.y, { steps: 5 });
      const carried = await paddock.friendPosition();
      expect(carried.y, 'lifted off the grass').toBeLessThan(300);

      // let go: it falls back down to the grass where it was dropped
      await page.mouse.dblclick(sky.x, sky.y);
      await expect(paddock.scene).not.toHaveClass(/carrying/);
      await game.wait(1_500);
      const landed = await paddock.friendPosition();
      expect(landed.y).toBe(326);
      expect(landed.x).toBeCloseTo(carried.x, 0);
      await expect(paddock.bubble).toHaveText('Biscuit: "Again! Again!"');
    });
  });
});
