import { test, expect } from './fixtures';

// What a phone needs to put the game on its Home Screen and open it like an app.
test.describe('Adding to the Home Screen', () => {
  test('the page links a manifest whose icons all load', async ({ game, page, request }) => {
    await game.seed();
    await game.open();

    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    const res = await request.get(new URL(href!, page.url()).href);
    expect(res.ok()).toBe(true);
    const manifest = await res.json();
    expect(manifest).toMatchObject({ short_name: 'Pony Pals', display: 'standalone', start_url: './' });

    const icons: { src: string; sizes: string }[] = manifest.icons;
    expect(icons.map((i) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
    for (const icon of icons) {
      const img = await request.get(new URL(icon.src, res.url()).href);
      expect(img.ok(), icon.src).toBe(true);
      expect(img.headers()['content-type']).toBe('image/png');
    }
  });

  test('iPhones get their own Home Screen icon and name', async ({ game, page, request }) => {
    await game.seed();
    await game.open();

    await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', 'Pony Pals');
    const touchIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
    expect((await request.get(new URL(touchIcon!, page.url()).href)).ok()).toBe(true);
  });

  test('the game asks the browser to keep its save', async ({ page, game }) => {
    await page.addInitScript(() => {
      (window as any).__persistAsked = false;
      if (navigator.storage) navigator.storage.persist = async () => { (window as any).__persistAsked = true; return true; };
    });
    await game.seed();
    await game.open();

    expect(await page.evaluate(() => (window as any).__persistAsked)).toBe(true);
  });
});
