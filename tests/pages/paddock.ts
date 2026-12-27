import { expect, type Locator, type Page } from '@playwright/test';

export type CareAction = 'feed' | 'play' | 'brush' | 'sleep' | 'mint' | 'muck' | 'farrier';
export type Stat = 'food' | 'fun' | 'energy' | 'clean' | 'hooves';

/** The main screen: adopting, the paddock picture, care buttons, friends and the shop. */
export class Paddock {
  readonly title: Locator;
  readonly bubble: Locator;
  readonly scene: Locator;
  readonly poos: Locator;
  readonly friend: Locator;
  readonly coins: Locator;
  readonly hearts: Locator;
  readonly previewBadge: Locator;

  constructor(readonly page: Page) {
    this.title = page.locator('#title');
    this.bubble = page.locator('#bubble');
    this.scene = page.locator('#scene');
    this.poos = page.locator('#poos .poo');
    this.friend = page.locator('#friendSpot');
    this.coins = page.locator('#coinCount');
    this.hearts = page.locator('#heartCount');
    this.previewBadge = page.locator('#pvBadge');
  }

  // ---- adopting ----
  readonly adoptPanel = () => this.page.locator('#adopt');
  readonly carePanel = () => this.page.locator('#care');

  async adopt(name: string, breed = 'Classic pony') {
    await this.page.getByLabel('What will you call your pony?').fill(name);
    await this.page.locator('#breedPick').getByRole('button', { name: breed }).click();
    await this.page.getByRole('button', { name: 'Adopt my pony!' }).click();
  }

  // ---- care ----
  care(action: CareAction): Locator {
    return this.page.locator(`#${action}`);
  }

  stat(key: Stat): Locator {
    return this.page.locator(`#val-${key}`);
  }

  async expectStats(expected: Partial<Record<Stat, number>>) {
    for (const [key, value] of Object.entries(expected)) {
      await expect(this.stat(key as Stat), `${key} bar`).toHaveText(String(value));
    }
  }

  /** A bar's value as a number (for "at least" / "at most" checks). */
  async statValue(key: Stat): Promise<number> {
    return Number(await this.stat(key).textContent());
  }

  async coinCount(): Promise<number> {
    return Number((await this.coins.textContent())?.match(/\d+/)?.[0]);
  }

  // ---- the friend's position in the paddock (read from its SVG transform) ----
  async friendPosition(): Promise<{ x: number; y: number }> {
    const t = (await this.friend.getAttribute('transform')) ?? '';
    const [x, y] = t.match(/translate\(([-\d.]+)[ ,]+([-\d.]+)\)/)!.slice(1).map(Number);
    return { x, y };
  }

  // ---- shop ----
  async openShopTab(label: string) {
    await this.page.locator('#tabs').getByRole('button', { name: label }).click();
  }

  shopItem(name: string): Locator {
    return this.page.locator('#items .item').filter({ has: this.page.locator('b', { hasText: new RegExp(`^${name}$`) }) });
  }
}
