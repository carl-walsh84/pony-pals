import { test, expect, makePony } from './fixtures';
import { Games } from './pages/games';

// these run up to a minute of game time, frame by frame: give them longer on a busy machine
test.slow();

const ready = (extra: Record<string, unknown> = {}) =>
  makePony({ energy: 90, owned: ['stable-rusty', 'saddle-plain'], saddle: 'saddle-plain', ...extra });

test.describe('The games menu', () => {
  test('lists all three games', async ({ game }) => {
    await game.seed();
    await game.open();

    await game.games.open();

    await expect(game.games.box).toBeVisible();
    await expect(game.games.title).toHaveText('Games');
    for (const name of ['Dressage', 'Show jumping', 'Poo Patrol']) await expect(game.games.gameCard(name)).toBeVisible();
  });

  test('riding games need a saddle', async ({ game }) => {
    await game.seed({ pony: makePony({ saddle: null }) });
    await game.open();
    await game.games.open();

    await game.games.pick('Show jumping');

    await expect(game.games.startButton).toBeDisabled();
    await expect(game.games.menu).toContainText('You need a saddle to ride!');
  });

  test('ability points add up from everything the pony is wearing', async ({ game }) => {
    await game.seed({ pony: ready({ owned: ['stable-rusty', 'saddle-starry', 'hat-bow'], saddle: 'saddle-starry', hat: 'hat-bow', shoes: 'golden' }) });
    await game.open();
    await game.games.open();
    await game.games.pick('Show jumping');

    const jump = game.games.ability('Jump'), luck = game.games.ability('Luck');
    await expect(jump.locator('.pips i.on')).toHaveCount(4);
    await expect(jump).toContainText('From: Starry night saddle +3, Golden horseshoes +1');
    await expect(luck.locator('.pips i.on')).toHaveCount(3);
    await expect(luck).toContainText('From: Mane bow +1, Golden horseshoes +2');
  });
});

test.describe('Show jumping', () => {
  test('pressing Space makes the pony jump', async ({ game, page }) => {
    await game.seed({ pony: ready() });
    await game.open();
    await game.games.open();
    await game.games.pick('Show jumping');
    await game.games.startButton.click();
    await game.wait(500);
    const before = Games.translateOf(await game.games.arenaPony.getAttribute('transform'));

    await page.keyboard.press('Space');
    await game.wait(300);

    const during = Games.translateOf(await game.games.arenaPony.getAttribute('transform'));
    expect(before.y - during.y, 'lifted into the air').toBeGreaterThan(40);
  });

  test('knocking down three poles ends the round, with results and a scoreboard entry', async ({ game }) => {
    await game.seed({ pony: ready({ energy: 90, coins: 100 }) });
    await game.open();
    await game.forceRandom(0.99);   // no apples or horseshoes to bump into, so the score is exactly 0
    await game.games.open();
    await game.games.pick('Show jumping');

    await game.games.startButton.click();
    await expect(game.page.locator('#jHudFaults')).toHaveText('Poles down: 0 of 3');
    await game.wait(40_000);   // never jump: every fence gets knocked down

    await expect(game.games.result).toBeVisible();
    await expect(game.games.result).toContainText('Fences cleared: 0');
    const saved = await game.savedPony();
    // a ride uses 15 energy (and a little more drains away while it's going on)
    expect(saved.energy).toBeLessThanOrEqual(75);
    expect(saved.energy).toBeGreaterThan(74);
    expect(await game.stored('pony-pals-jump')).toEqual([expect.objectContaining({ name: 'Sparkle', rider: 'Lily', pts: 0 })]);
  });
});

test.describe('Poo Patrol', () => {
  test('a whole game: play for 45 seconds, then see the results @mobile', async ({ game }) => {
    await game.seed({ pony: makePony({ coins: 100 }) });
    await game.open();
    await game.forceRandom(0.5);   // a steady game, and no splat at the end
    await game.games.open();
    await game.games.pick('Poo Patrol');
    await expect(game.games.startButton).toBeEnabled();   // no saddle needed

    await game.games.startButton.click();
    await expect(game.games.field).toBeVisible();
    await game.wait(50_000);

    await expect(game.games.result).toBeVisible();
    await expect(game.games.result).toContainText('Poos scooped:');
    expect(await game.stored('pony-pals-scoop')).toHaveLength(1);
  });

  test('tapping the paddock sends the rider running there @mobile', async ({ game, page }) => {
    await game.seed();
    await game.open();
    await game.games.open();
    await game.games.pick('Poo Patrol');
    await game.games.startButton.click();
    await game.wait(100);
    const start = Games.translateOf(await game.games.rider.getAttribute('transform'));

    const box = (await game.games.field.boundingBox())!;
    const target = { x: box.x + box.width * 0.75, y: box.y + box.height * 0.85 };
    if (test.info().project.name === 'mobile') await page.touchscreen.tap(target.x, target.y);
    else await page.mouse.click(target.x, target.y);
    await game.wait(1_500);

    const after = Games.translateOf(await game.games.rider.getAttribute('transform'));
    expect(after.x - start.x, 'ran to the right').toBeGreaterThan(100);
  });
});

test.describe('Dressage', () => {
  test('starting the Intro test shows the arrow pads and score', async ({ game, page }) => {
    await game.seed({ pony: ready() });
    await game.open();
    await game.games.open();
    await game.games.pick('Dressage');

    await page.locator('#tests').getByRole('button', { name: /Intro test/ }).click();

    await expect(page.locator('#hudTest')).toHaveText('Intro test');
    await expect(page.locator('#hudScore')).toHaveText('0.0%');
    await expect(page.locator('#pads button')).toHaveCount(4);
  });
});
