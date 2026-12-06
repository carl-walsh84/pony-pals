import { type Locator, type Page } from '@playwright/test';

/** The full-screen games area: the games menu, show jumping, Poo Patrol and dressage. */
export class Games {
  readonly box: Locator;
  readonly title: Locator;
  readonly menu: Locator;
  readonly startButton: Locator;
  readonly result: Locator;
  readonly abilities: Locator;
  readonly arenaPony: Locator;
  readonly rider: Locator;
  readonly field: Locator;

  constructor(readonly page: Page) {
    this.box = page.locator('#rideBox');
    this.title = page.locator('#rideTitle');
    this.menu = page.locator('#gameMenu');
    this.startButton = page.locator('#gameStart');
    this.result = page.locator('#rideResult');
    this.abilities = page.locator('#gameMenu .abil > div');
    this.arenaPony = page.locator('#arenaPony');
    this.rider = page.locator('#sRider');
    this.field = page.locator('#field');
  }

  async open() {
    await this.page.locator('#ride').click();
  }

  gameCard(name: string): Locator {
    return this.page.locator('#gameList').getByRole('button', { name: new RegExp(`^${name}`) });
  }

  async pick(name: string) {
    await this.gameCard(name).click();
  }

  ability(name: 'Jump' | 'Luck' | 'Scoop'): Locator {
    return this.abilities.filter({ has: this.page.locator('b', { hasText: new RegExp(`^${name}$`) }) });
  }

  /** The y position from an SVG transform="translate(x y) ..." */
  static translateOf(transform: string | null): { x: number; y: number } {
    const [x, y] = (transform ?? '').match(/translate\(([-\d.]+)[ ,]+([-\d.]+)\)/)!.slice(1).map(Number);
    return { x, y };
  }
}
