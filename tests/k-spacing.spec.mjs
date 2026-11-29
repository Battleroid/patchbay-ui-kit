// Spacing between components, as an app sees it: demo.css is blocked, so only patchbay.css spaces the example markup.
// Two stacked components must never touch; Stack gaps, the page column and the notice slot keep their sizes.
import { test, expect } from '@playwright/test';

async function load(page, { width = 1280 } = {}) {
  await page.setViewportSize({ width, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' }); // measure where things land, not mid-animation
  await page.route('**/demo.css', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.goto('/tests/fixtures/csp.html');
  await page.waitForFunction(() => window.pbReady === true);
}

// Components that read as a box or a block of their own. Two of them stacked closer than 8px (space-2) touch.
const BLOCKS = ['.pb-notice', '.pb-tablewrap', '.pb-card', '.pb-fieldset', 'form', '.pb-errsum', '.pb-toolbar', '.pb-pager', '.pb-pagehead',
  '.pb-empty', '.pb-drop', '.pb-dropset', '.pb-upq', '.pb-statusbanner', '.pb-services', '.pb-files', '.pb-log', '.pb-term', '.pb-code',
  '.pb-chart', '.pb-legend', '.pb-list', '.pb-field', '.pb-input', '.pb-select', '.pb-eyebrow', '.pb-note', '.pb-meterbar', '.pb-sortable',
  '.pb-dash', '.pb-layout', '.pb-medialist', '.pb-evcal', '.pb-cron__next'].join(',');

// Layout contexts: plain wrappers and the kit containers that lay components out. Inside any other pb- element the spacing is
// that component's own design (a toolbar on its table, rows in a list), so it isn't checked here.
const LAYOUT = ['.pb-stack', '.pb-shell__inner', '.pb-layout', '.pb-layout__aside', '.pb-settings__main', '.pb-dash', '.pb-form', '.pb-fieldset',
  '.pb-dialog__body', '.pb-card', '.pb-auth__card', '.pb-notice__body', '.fx'].join(',');

// Every pair of visible neighbors in a layout context, each a block or holding one, where one sits under the other with less than
// `min` px between them. A parent with a pb-demo-* class is skipped: that layout is the showcase, not kit markup.
function touching(page, root, min = 8) {
  return page.evaluate(([root, sel, layout, min]) => {
    const out = [];
    const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).position !== 'absolute' && getComputedStyle(el).position !== 'fixed'; };
    const blockish = (el) => el.matches(sel) || !!el.querySelector(sel);
    const layoutCtx = (el) => !/pb-demo-/.test(el.className) && (el.matches(layout) || !/(^|\s)pb-/.test(el.className));
    const name = (el) => `<${el.tagName.toLowerCase()}${el.className ? ` class="${el.className}"` : ''}>`;
    for (const parent of document.querySelectorAll(`${root}, ${root} *`)) {
      if (!layoutCtx(parent) || parent.matches('dialog:not([open]), template, script, svg, svg *, table, table *')) continue;
      const kids = [...parent.children].filter(shown);
      for (let i = 0; i + 1 < kids.length; i++) {
        const a = kids[i], b = kids[i + 1];
        if (!blockish(a) || !blockish(b)) continue;
        const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
        const overlap = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
        if (overlap <= 0 || rb.top < ra.bottom - 1) continue;
        const gap = Math.round(rb.top - ra.bottom);
        if (gap < min) out.push(`${(a.closest('[data-fixture]') || {}).dataset?.fixture}: ${name(a)} then ${name(b)} are ${gap}px apart`);
      }
    }
    return [...new Set(out)];
  }, [root, BLOCKS, LAYOUT, min]);
}
const gapBetween = (page, a, b) => page.evaluate(([a, b]) => Math.round(document.querySelector(b).getBoundingClientRect().top - document.querySelector(a).getBoundingClientRect().bottom), [a, b]);

for (const width of [1280, 375]) {
  test(`no stacked components touch without demo.css at ${width}px`, async ({ page }) => {
    await load(page, { width });
    // Reveal the feedback that appears later, so it is measured where it lands. (The fixture runs no example glue, so do it here.)
    await page.evaluate(() => {
      for (const n of ['Notice', 'Stack']) pbNoticeInto(document.querySelector(`[data-fixture="${n}"] :is([data-notice-target], [data-stack-slot])`), { variant: 'down', title: 'Could not save', dismissible: true });
      document.querySelector('[data-fixture="ApiTokens"] [data-tok-once]').hidden = false;
    });
    expect(await touching(page, '[data-fixture]')).toEqual([]);
  });
}

test('ApiTokens: the new token notice sits 16px above the table, inside a spaced dialog', async ({ page }) => {
  await load(page);
  const s = '[data-fixture="ApiTokens"]';
  await page.evaluate((s) => document.querySelector(`${s} [data-tok-dialog]`).showModal(), s);
  await expect(page.locator(`${s} [data-tok-dialog]`)).toBeVisible();
  expect(await touching(page, `${s} [data-tok-dialog]`)).toEqual([]);
  // The dialog is a child of the stack; the stack must not take away the margins that center it.
  const off = await page.evaluate((s) => { const r = document.querySelector(`${s} [data-tok-dialog]`).getBoundingClientRect(); return [Math.round(r.top), Math.round(innerHeight - r.bottom)]; }, s);
  expect(off[0]).toBeGreaterThan(0);
  expect(Math.abs(off[0] - off[1])).toBeLessThanOrEqual(2);
  await page.evaluate((s) => { document.querySelector(`${s} [data-tok-dialog]`).close(); document.querySelector(`${s} [data-tok-once]`).hidden = false; }, s);
  expect(await gapBetween(page, `${s} [data-tok-once]`, `${s} .pb-tablewrap`)).toBe(16);
  expect(await gapBetween(page, `${s} .pb-pagehead`, `${s} [data-tok-once]`)).toBe(24);
  expect(await gapBetween(page, `${s} [data-tok-once] .pb-notice__body > span:first-child`, `${s} [data-tok-once] .pb-input`)).toBe(8);
});

test('ShareDialog: the body spaces its sections without demo.css', async ({ page }) => {
  await load(page);
  await page.evaluate(() => { const d = document.querySelector('[data-fixture="ShareDialog"] dialog'); if (!d.open) d.showModal(); });
  await expect(page.locator('[data-fixture="ShareDialog"] dialog')).toBeVisible();
  expect(await touching(page, '[data-fixture="ShareDialog"] dialog')).toEqual([]);
});

test('Stack: an empty notice slot takes no space, and gives it back after dismiss', async ({ page }) => {
  await load(page);
  const s = '[data-fixture="Stack"]';
  const head = `${s} section:first-child > .pb-toolbar`, table = `${s} .pb-tablewrap`;
  expect(await gapBetween(page, head, table)).toBe(24);
  await page.evaluate((s) => pbNoticeInto(document.querySelector(`${s} [data-stack-slot]`), { variant: 'down', title: 'Could not save the share', dismissible: true }), s);
  const n = page.locator(`${s} [data-stack-slot] .pb-notice`);
  await expect(n).toBeVisible();
  expect(await gapBetween(page, head, `${s} [data-stack-slot]`)).toBe(24);
  expect(await gapBetween(page, `${s} [data-stack-slot]`, table)).toBe(16);
  await n.locator('[data-x]').click();
  await expect(page.locator(`${s} [data-stack-slot]`)).toBeFocused();
  await page.locator(`${s} [data-stack-ok]`).focus();
  await expect(page.locator(`${s} [data-stack-slot]`)).toBeHidden();
  expect(await gapBetween(page, head, table)).toBe(24);
});

test('Stack gaps follow the scale and tighten in compact density', async ({ page }) => {
  await load(page);
  const gaps = () => page.evaluate(() => ['pb-stack--xs', 'pb-stack--sm', '', 'pb-stack--lg'].map((m) => {
    const d = document.createElement('div'); d.className = `pb-stack ${m}`; document.querySelector('[data-fixture="Stack"]').appendChild(d);
    const g = getComputedStyle(d).rowGap; d.remove(); return g;
  }));
  expect(await gaps()).toEqual(['8px', '16px', '24px', '32px']);
  await page.evaluate(() => document.documentElement.setAttribute('data-density', 'compact'));
  expect(await gaps()).toEqual(['8px', '12px', '16px', '24px']);
});

test('AppShell: the page column spaces the page head from the content by 24px', async ({ page }) => {
  await load(page);
  const s = '[data-fixture="AppShell"] .pb-shell__inner';
  expect(await gapBetween(page, `${s} > .pb-pagehead`, `${s} > .pb-layout`)).toBe(24);
  const mb = await page.evaluate((s) => getComputedStyle(document.querySelector(`${s} > .pb-pagehead`)).marginBottom, s);
  expect(mb).toBe('0px');
});

test('Stack on a card: head and foot keep their places, and the foot strip still reaches the edges', async ({ page }) => {
  await load(page);
  const r = await page.evaluate(() => {
    const c = document.createElement('div'); c.className = 'pb-card pb-stack pb-stack--sm';
    c.innerHTML = '<div class="pb-card__head"><h3 class="pb-card__title">Danger zone</h3></div><p>Removes the user and their files.</p><div class="pb-card__foot"><button type="button" class="pb-btn">Delete user</button></div>';
    document.querySelector('[data-fixture="Stack"]').appendChild(c);
    const box = c.getBoundingClientRect(), bw = parseFloat(getComputedStyle(c).borderLeftWidth);
    const [h, p, f] = ['.pb-card__head', 'p', '.pb-card__foot'].map((s) => c.querySelector(s).getBoundingClientRect());
    return { left: Math.round(f.left - box.left - bw), right: Math.round(box.right - f.right - bw), bottom: Math.round(box.bottom - f.bottom - bw), head: Math.round(p.top - h.bottom), foot: Math.round(f.top - p.bottom) };
  });
  expect(r).toEqual({ left: 0, right: 0, bottom: 0, head: 16, foot: 16 });
});
