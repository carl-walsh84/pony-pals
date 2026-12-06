import { test, expect, makePony, poo } from './fixtures';

const threePoos = () => makePony({ coins: 100, poos: [poo(110), poo(480), poo(530)] });

test.describe('Poos and mucking out', () => {
  test('poos show in the paddock and on the Muck out button', async ({ game }) => {
    await game.seed({ pony: threePoos() });
    await game.open();

    await expect(game.paddock.poos).toHaveCount(3);
    await expect(game.paddock.care('muck')).toHaveText('Muck out (3)');
  });

  test('the rider walks over and scoops every poo', async ({ game }) => {
    await game.seed({ pony: threePoos() });
    await game.open();
    await game.forceRandom(0.9);   // no splat this time
    const { paddock } = game;

    await paddock.care('muck').click();
    await expect(paddock.bubble).toHaveText('Lily grabs the shovel. Time to muck out!');
    expect(await paddock.coinCount()).toBe(105);   // mucking out earns once, not per poo
    await expect(paddock.poos).toHaveCount(3);     // the rider hasn't got there yet

    await game.wait(20_000);

    await expect(paddock.poos).toHaveCount(0);
    await expect(paddock.care('muck')).toHaveText('Muck out');
    await expect(paddock.scene.locator('.flung')).toHaveCount(0);
    expect((await game.savedPony()).poos).toEqual([]);
  });

  test('pressing Muck out again while the rider is busy doesn\'t earn twice', async ({ game }) => {
    await game.seed({ pony: threePoos() });
    await game.open();

    await game.paddock.care('muck').click();
    await game.paddock.care('muck').click();

    await expect(game.paddock.bubble).toHaveText('Lily is already on it!');
    expect(await game.paddock.coinCount()).toBe(105);
  });

  test('sometimes the last poo gets flung at the screen. SPLAT!', async ({ game }) => {
    await game.seed({ pony: threePoos() });
    await game.open();
    await game.forceRandom(0.05);   // under POO_SPLAT_CHANCE (0.1)

    await game.paddock.care('muck').click();
    const flung = game.paddock.scene.locator('.flung');
    await game.waitUntil(async () => (await flung.count()) > 0);   // the bubble only shows for a moment

    await expect(game.paddock.bubble).toHaveText('Oops! Lily flung it right at you! SPLAT!');
    await expect(flung).toHaveCount(1);
    await game.wait(5_000);
    await expect(game.paddock.poos).toHaveCount(0);
  });

  test('tapping one poo scoops just that one', async ({ game }) => {
    await game.seed({ pony: threePoos() });
    await game.open();
    await game.forceRandom(0.9);

    await game.paddock.poos.first().click();
    await game.wait(10_000);

    await expect(game.paddock.poos).toHaveCount(2);
    await expect(game.paddock.care('muck')).toHaveText('Muck out (2)');
  });

  test('poos drag the Fancy rating down, and mucking out brings it back', async ({ game }) => {
    const smart = { clean: 90, owned: ['stable-rusty', 'saddle-pink'], saddle: 'saddle-pink' };
    await game.seed({ pony: makePony({ ...smart, poos: [poo(110), poo(480), poo(530), poo(560)] }) });
    await game.open();
    await game.forceRandom(0.9);
    const fancy = game.page.locator('#fancyWord');
    const withPoos = await fancy.textContent();

    await game.paddock.care('muck').click();
    await game.wait(25_000);

    await expect(game.paddock.poos).toHaveCount(0);
    await expect(fancy).not.toHaveText(withPoos!);
  });
});

test.describe('With reduced motion turned on', () => {
  test.use({ reducedMotion: 'reduce' });

  test('mucking out happens straight away, with no walking', async ({ game }) => {
    await game.seed({ pony: threePoos() });
    await game.open();

    await game.paddock.care('muck').click();

    await expect(game.paddock.poos).toHaveCount(0);
  });
});
