// The time-series chart's zoom, on the CSP fixture: nothing is drawn outside the plot.
import { test, expect } from '@playwright/test';

const DAY = 864e5, T0 = Date.UTC(2026, 10, 1, 12);

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/fixtures/csp.html');
  await page.evaluate(([day, t0]) => {
    const ts = document.querySelector('[data-fixture="TimeRange"] [data-ts]');
    // The fixture's glue reloads its own data on zoom; keep the event from reaching it.
    ts.addEventListener('pb:zoom', (e) => e.stopImmediatePropagation(), { capture: true });
    ts.id = 'ts-test';
    ts.pbSetData({ unit: '/day', max: 8, xFormat: 'date', series: [{ name: 'Views', c: 'var(--chart-1)', data: Array.from({ length: 30 }, (_, i) => [t0 + i * day, i % 9]) }] });
    ts.scrollIntoView({ block: 'center' });
  }, [DAY, T0]);
});

const drag = async (page, from, to) => {
  const box = await page.locator('#ts-test .pb-ts__plot').boundingBox();
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + from, y);
  await page.mouse.down();
  await page.mouse.move(box.x + to, y, { steps: 4 });
  await page.mouse.up();
};

test('time series: a zoomed line stays inside the plot', async ({ page }) => {
  await page.evaluate(([day, t0]) => document.querySelector('#ts-test').pbZoom(t0 + 9.5 * day, t0 + 14.5 * day), [DAY, T0]);
  const r = await page.evaluate(() => {
    const svg = document.querySelector('#ts-test .pb-ts__plot svg'), line = svg.querySelector('.pb-ts__line');
    const g = line.closest('[clip-path]'), id = g.getAttribute('clip-path').slice(5, -1), rect = svg.querySelector('#' + id + ' rect');
    const b = line.getBBox(), n = (k) => +rect.getAttribute(k);
    return { ids: document.querySelectorAll('#' + id).length, area: g.contains(svg.querySelector('.pb-ts__area')), line: [b.x, b.x + b.width], clip: [n('x'), n('x') + n('width')], w: svg.clientWidth };
  });
  expect(r.ids).toBe(1);
  expect(r.area).toBe(true);
  // The path does run past the plot (to its next points); the clip is what holds it in.
  expect(r.line[0]).toBeLessThan(r.clip[0]);
  expect(r.line[1]).toBeGreaterThan(r.clip[1]);
  expect(r.clip[0]).toBeGreaterThanOrEqual(0);
  expect(r.clip[1]).toBeLessThanOrEqual(r.w);
});

test('time series: the crosshair reads only points inside the zoom', async ({ page }) => {
  await page.evaluate(([day, t0]) => document.querySelector('#ts-test').pbZoom(t0 + 9.6 * day, t0 + 14.4 * day), [DAY, T0]);
  const box = await page.locator('#ts-test .pb-ts__plot').boundingBox();
  for (const x of [42, box.width - 10]) {
    await page.mouse.move(box.x + x, box.y + 40);
    const cx = await page.locator('#ts-test .pb-ts__cross').getAttribute('x1');
    expect(+cx).toBeGreaterThanOrEqual(40);
    expect(+cx).toBeLessThanOrEqual(box.width - 8);
  }
});

test('time series: a drag over fewer than two points does not zoom', async ({ page }) => {
  const reset = page.locator('#ts-test .pb-ts__reset');
  const step = await page.evaluate(([day, t0]) => { const X = document.querySelector('#ts-test')._X; return [X(t0 + 10 * day), X(t0 + 11 * day), X(t0 + 16 * day)]; }, [DAY, T0]);
  await drag(page, step[0] + 2, step[1] - 2);
  await expect(reset).toBeHidden();
  await drag(page, step[0] - 2, step[2] + 2);
  await expect(reset).toBeVisible();
});

test('media grid: --tile-min sets the smallest tile', async ({ page }) => {
  const [min, w] = await page.evaluate(() => {
    const g = document.querySelector('[data-fixture="Media"] .pb-mediagrid');
    g.style.setProperty('--tile-min', '260px');
    return [260, g.firstElementChild.getBoundingClientRect().width];
  });
  expect(w).toBeGreaterThanOrEqual(min);
});
