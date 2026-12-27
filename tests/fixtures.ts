import { test as base, expect, type Page } from '@playwright/test';
import { Paddock } from './pages/paddock';
import { Games } from './pages/games';

/** All tests run on a fake clock that starts here, so time-based behaviour is exact. */
export const START = new Date('2026-12-06T10:00:00Z');

export const SAVE_KEY = 'pony-paddock-v1';

/** Days, as the game counts them (the browser runs on London time; see playwright.config.ts). */
export const DAY = 24 * 60 * 60 * 1000;
export const TODAY = Date.UTC(2026, 11, 6) / DAY;   // START's day number
export const RIDER_KEY = 'pony-pals-rider';

export const RIDER = { name: 'Lily', skin: '#f1c9a0', hair: '#d9a441', style: 'Ponytail', hat: '#ff5fa8', top: '#8f5bff' };

/** A saved pony, with sensible middle-of-the-road values. Override whatever a test cares about. */
export function makePony(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Sparkle', coat: '#ffc2d9', mane: '#8f5bff', breed: 'classic',
    born: START.getTime(), last: START.getTime(),
    food: 50, fun: 50, energy: 80, clean: 50, hooves: 90, asleep: false,
    coins: 100, hearts: 3, owned: ['stable-rusty'], stable: 'stable-rusty', shoes: 'standard',
    decor: [], poos: [], pooClock: 0,
    // today already counts towards the streak, so care actions earn just their usual coins
    streak: { days: 1, last: TODAY, best: 1, bales: 0 },
    ...overrides,
  };
}

/** A poo at x (keep x below 150 or above 450 so the pony isn't standing on it). */
export const poo = (x: number, y = 320) => ({ x, y, t: START.getTime() });

type Seed = { pony?: Record<string, unknown> | null; rider?: Record<string, unknown> | null; storage?: Record<string, unknown> };

export class Game {
  readonly paddock: Paddock;
  readonly games: Games;
  constructor(readonly page: Page) {
    this.paddock = new Paddock(page);
    this.games = new Games(page);
  }

  /**
   * Put a save into localStorage before the game loads.
   * It only seeds once per tab, so page.reload() keeps whatever the game saved (for persistence tests).
   */
  async seed({ pony = makePony(), rider = RIDER, storage = {} }: Seed = {}) {
    const items: Record<string, string> = {};
    if (pony) items[SAVE_KEY] = JSON.stringify(pony);
    if (rider) items[RIDER_KEY] = JSON.stringify(rider);
    for (const [k, v] of Object.entries(storage)) items[k] = JSON.stringify(v);
    await this.page.addInitScript((data) => {
      if (sessionStorage.getItem('__seeded')) return;
      sessionStorage.setItem('__seeded', '1');
      localStorage.clear();
      for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v);
    }, items);
  }

  /** Make Math.random return this value (null = really random again). Works before or after the page loads. */
  async forceRandom(value: number | null) {
    await this.page.addInitScript((v) => { (window as any).__rnd = v; }, value);
    await this.page.evaluate((v) => { (window as any).__rnd = v; }, value).catch(() => {});
  }

  /**
   * Load the game, then stop the clock. From here on game time only moves when a test says so
   * (wait / skipAhead / waitUntil), so a slow or busy machine can't change what happens.
   */
  async open() {
    await this.page.goto('index.html')   // relative, so it works under /pony-pals/ on the live site too;
    await this.freeze();
  }

  /** Let game time pass, running every timer and animation frame along the way. */
  async wait(ms: number) {
    await this.page.clock.runFor(ms);
  }

  /** Jump ahead in time (timers that were due fire once), like closing the laptop for a while. */
  async skipAhead(ms: number) {
    await this.page.clock.fastForward(ms);
  }

  /** Stop the clock: nothing moves until wait()/skipAhead(). Use it when something on screen never stops wandering about. */
  async freeze() {
    // pauseAt can't go backwards, and the clock keeps ticking while we talk to the browser:
    // aim a little ahead, and further ahead each time if a busy machine still beats us to it
    for (let margin = 1_000; ; margin *= 2) {
      const now = await this.page.evaluate(() => Date.now());
      try { return await this.page.clock.pauseAt(now + margin); }
      catch (e) { if (!/past/.test(String(e)) || margin >= 32_000) throw e; }
    }
  }

  /** Let game time pass in small steps until something happens (for short-lived things like a speech bubble). */
  async waitUntil(happened: () => Promise<boolean>, { step = 250, max = 30_000 } = {}) {
    for (let t = 0; t < max; t += step) {
      if (await happened()) return;
      await this.page.clock.runFor(step);
    }
    throw new Error(`Nothing happened within ${max}ms of game time`);
  }

  async savedPony() {
    return this.page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), SAVE_KEY);
  }

  async stored(key: string) {
    return this.page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), key);
  }
}

/** Get a page ready for the game: offline fonts, a controllable Math.random, and the fake clock. */
export async function gameOn(page: Page) {
  // keep the tests offline and fast: no Google Fonts
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort());
  // a controllable Math.random (see Game.forceRandom)
  await page.addInitScript(() => {
    const real = Math.random.bind(Math);
    (window as any).__rnd = (window as any).__rnd ?? null;
    Math.random = () => (typeof (window as any).__rnd === 'number' ? (window as any).__rnd : real());
  });
  await page.clock.install({ time: START });
  return new Game(page);
}

export const test = base.extend<{ game: Game; otherPhone: Game }>({
  game: async ({ page }, use) => {
    await use(await gameOn(page));
  },
  /** A second, completely separate browser (nothing saved in it), like picking up a different phone. */
  otherPhone: async ({ browser, baseURL, viewport, userAgent, isMobile, hasTouch, deviceScaleFactor, timezoneId, locale }, use) => {
    const context = await browser.newContext({ baseURL, viewport, userAgent, isMobile, hasTouch, deviceScaleFactor, timezoneId, locale });
    await use(await gameOn(await context.newPage()));
    await context.close();
  },
});

export { expect };
