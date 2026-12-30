import { expect, test } from '../dashboard.js';

const PLAYERS_OFF = { 'media_player.wohnzimmer': 'off', 'media_player.tv': 'off' };
const requests = async (dashboard) =>
  (await dashboard.calls()).filter(([domain]) => domain === 'wohnung_3d').map(([, , data]) => data);
/** From the button on the media card of the details page. */
const openPage = async (dashboard) => {
  await dashboard.click('.details-handle');
  await dashboard.wait(1);
  await dashboard.click('[data-card=media] [data-trending=open]');
};
const setSeerr = (dashboard, changes) =>
  dashboard.page.evaluate((c) => Object.assign(window.preview.homeAssistant, c), changes);

test('a movie is requested after a question', async ({ dashboard }) => {
  await dashboard.open();
  await openPage(dashboard);
  await expect(dashboard.$('.trending')).toBeVisible();
  await expect(dashboard.$('.title-lists li')).toHaveCount(20);
  await dashboard.click('[data-trending="ask:movie:101"]');
  expect(await requests(dashboard)).toEqual([]);
  await dashboard.click('.question [data-trending=cancel]');
  await expect(dashboard.$('.question')).toHaveCount(0);

  await dashboard.click('.title-lists [data-trending="ask:movie:101"]');
  await dashboard.click('.question .is-main');
  expect(await requests(dashboard)).toEqual([{ media_type: 'movie', media_id: 101 }]);
  await expect(dashboard.$('.question')).toHaveCount(0);
  await expect(dashboard.$('.title-lists [data-trending="ask:movie:101"] .title-status')).toHaveText(
    'Requested',
  );
});

test('seasons of a show can be chosen', async ({ dashboard }) => {
  await dashboard.open();
  await openPage(dashboard);
  const main = dashboard.$('.question .is-main');
  await dashboard.click('[data-trending="ask:tv:201"]');
  await expect(main).toBeDisabled();
  await dashboard.click('[data-trending="season:3"]');
  await expect(main).toHaveText('Request season 3');
  await dashboard.click('[data-trending="season:1"]');
  await expect(dashboard.$('[data-trending="season:1"]')).toBeFocused();
  await dashboard.click(main);

  // what is there or requested cannot be chosen again
  await dashboard.click('[data-trending="ask:tv:201"]');
  await expect(dashboard.$('[data-trending="season:1"]')).toBeDisabled();
  await expect(main).toHaveText('Request season 2');

  await dashboard.click('[data-trending=cancel]');
  await dashboard.click('[data-trending="ask:tv:205"]');
  await dashboard.click('[data-trending=seasons]');
  await expect(main).toHaveText('Request 4 seasons');
  await dashboard.click('[data-trending=seasons]');
  await expect(main).toBeDisabled();
  await dashboard.click('[data-trending=seasons]');
  await dashboard.click(main);
  expect(await requests(dashboard)).toEqual([
    { media_type: 'tv', media_id: 201, seasons: [1, 3] },
    { media_type: 'tv', media_id: 205, seasons: [3, 4, 5, 6] },
  ]);
});

test('a single season needs no choice, titles in the library no request', async ({ dashboard }) => {
  await dashboard.open();
  await openPage(dashboard);
  await dashboard.click('[data-trending="ask:tv:204"]');
  await expect(dashboard.$('.season-buttons')).toHaveCount(0);
  await dashboard.click('.question .is-main');
  expect(await requests(dashboard)).toEqual([{ media_type: 'tv', media_id: 204, seasons: [1] }]);
  for (const title of ['movie:102', 'tv:208']) {
    await dashboard.click(`[data-trending="ask:${title}"]`);
    await expect(dashboard.$('.question .is-main')).toHaveCount(0);
    await dashboard.click('.question [data-trending=cancel]');
  }
});

test('the recommendations change every three minutes', async ({ dashboard }) => {
  await dashboard.open({ states: PLAYERS_OFF });
  const picks = dashboard.$('.media .picks:not(.is-leaving) .poster');
  const first = ['The Last Lighthouse', 'Harbour Street', 'North of Winter', 'Glass Kingdom'];
  await expect(picks).toHaveText(first);
  await dashboard.wait(170);
  await expect(picks).toHaveText(first);
  for (let i = 0; i < 16 && (await picks.first().textContent()) === first[0]; i++) await dashboard.wait(1);
  await expect(picks).toHaveText(['Second Harvest', 'Late Checkout', 'Velvet Heist', 'Signal Lost']);
  await expect(dashboard.$('.is-leaving')).toHaveCount(1);
  await dashboard.wait(3);
  await expect(dashboard.$('.is-leaving')).toHaveCount(0);
});

test('on the details page it closes back to the cards, step by step', async ({ dashboard, page }) => {
  await dashboard.open();
  await openPage(dashboard);
  await dashboard.click('[data-trending="ask:movie:101"]');
  await page.keyboard.press('Escape');
  await expect(dashboard.$('.question')).toHaveCount(0);
  await expect(dashboard.$('.trending')).toBeVisible();
  await dashboard.drag([300, 300], [600, 4]);
  await expect(dashboard.$('.trending')).toBeHidden();
  await expect(dashboard.$('.details-page')).toBeVisible();
});

test('recommends new titles while nothing is playing', async ({ dashboard }) => {
  await dashboard.open({ states: PLAYERS_OFF });
  const picks = dashboard.$('.media .picks .poster');
  await expect(picks).toHaveText([
    'The Last Lighthouse',
    'Harbour Street',
    'North of Winter',
    'Glass Kingdom',
  ]);
  // the whole box opens the page
  for (const place of [picks.nth(2), '.media b']) {
    await dashboard.click(place);
    await dashboard.wait(1);
    await expect(dashboard.$('.trending')).toBeVisible();
    await dashboard.click('[data-trending=close]');
    await dashboard.wait(1);
    await expect(dashboard.$('.details')).toBeHidden();
  }
  await dashboard.click(picks.first());
  await dashboard.wait(1);
  await dashboard.click('[data-trending="ask:movie:101"]');
  await dashboard.click('.question .is-main');
  await dashboard.click('[data-trending=close]');
  await dashboard.wait(1);
  await expect(picks.first()).toHaveText('North of Winter');

  await dashboard.setStates({ 'media_player.tv': 'playing' });
  await expect(picks).toHaveCount(0);
  await expect(dashboard.$('.media .track')).toBeVisible();
  await expect(dashboard.$('.media [data-trending]')).toHaveCount(0);
});

test('says why something does not work', async ({ dashboard }) => {
  await dashboard.open();
  await openPage(dashboard);
  await dashboard.click('[data-trending="ask:movie:101"]');
  await setSeerr(dashboard, { seerrError: { code: 'refused', message: 'Movie Quota exceeded.' } });
  await dashboard.click('.question .is-main');
  await expect(dashboard.$('.question [role=alert]')).toHaveText('Seerr says: Movie Quota exceeded.');
  await expect(dashboard.$('.question .is-main')).toBeEnabled();
});

test('an old integration is explained, and leaves the 3D view alone', async ({ dashboard, page }) => {
  await page.addInitScript(() => {
    addEventListener('DOMContentLoaded', () => {
      window.preview.homeAssistant.seerrError = { code: 'unknown_command', message: 'Unknown command.' };
    });
  });
  await dashboard.open();
  await openPage(dashboard);
  await expect(dashboard.$('.trending .empty')).toContainText('Copy its folder again');
  await dashboard.click('[data-trending=close]');
  await dashboard.click('.details-back');
  await dashboard.wait(1);
  await dashboard.setStates(PLAYERS_OFF);
  await expect(dashboard.$('.media')).toBeHidden();
});

test('a button opens Seerr in the browser, if its address is known', async ({ dashboard, page }) => {
  await page.context().route('http://homeserver:5055/', (route) => route.fulfill({ body: 'Seerr' }));
  await dashboard.open({ config: { seerr_url: 'http://homeserver:5055' } });
  await openPage(dashboard);
  const opened = page.waitForEvent('popup');
  await dashboard.click('.see-all');
  await expect(await opened).toHaveURL('http://homeserver:5055/');
  await dashboard.card((card) => {
    card.setConfig({});
    card.trending.render();
  });
  await expect(dashboard.$('.see-all')).toHaveCount(0);
});

for (const [width, height] of [
  [960, 640],
  [1200, 800],
  [1600, 1067],
])
  test(`the lists fit ${width} × ${height}`, async ({ dashboard, page }) => {
    await page.setViewportSize({ width, height });
    await dashboard.open({ config: { seerr_url: 'http://homeserver:5055' } });
    await openPage(dashboard);
    const cut = await dashboard.card((card) =>
      [...card.shadowRoot.querySelectorAll('.trending-page, .title-lists section, .title-lists button')]
        .filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)
        .map((e) => e.textContent.trim()),
    );
    expect(cut).toEqual([]);
  });

test('on a phone the lists stand below each other and scroll', async ({ dashboard, page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await dashboard.open({ states: PLAYERS_OFF });
  await dashboard.click('.media .picks');
  await dashboard.wait(1);
  const boxes = await dashboard.card((card) =>
    [...card.shadowRoot.querySelectorAll('.title-lists li')].map((e) => {
      const { top, bottom } = e.getBoundingClientRect();
      return [top, bottom];
    }),
  );
  expect(boxes).toHaveLength(20);
  for (let i = 1; i < boxes.length; i++) expect(boxes[i][0]).toBeGreaterThanOrEqual(boxes[i - 1][1]);
});

test('a show with many seasons fits a phone and the tablet', async ({ dashboard, page }) => {
  await dashboard.open();
  await dashboard.page.evaluate(() => {
    const [show] = window.preview.homeAssistant.trending.shows;
    show.seasons = Array.from({ length: 52 }, (_, i) => ({
      number: i + 1,
      status: i % 9 ? null : 'available',
    }));
  });
  await openPage(dashboard);
  await dashboard.click('[data-trending="ask:tv:201"]');
  for (const size of [
    { width: 1200, height: 800 },
    { width: 390, height: 760 },
  ]) {
    await page.setViewportSize(size);
    // the browser reports the new size a moment later, in real time
    await expect(dashboard.$('.stage')).toHaveCSS('height', `${size.height}px`);
    await dashboard.wait(1);
    const box = await dashboard.$('.question').boundingBox();
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);
    await dashboard.$('.question .is-main').scrollIntoViewIfNeeded();
    await expect(dashboard.$('.question .is-main')).toBeInViewport();
  }
});

test('the start view leaves the balcony free, also after a room was open', async ({ dashboard }) => {
  await dashboard.open({ states: PLAYERS_OFF });
  await dashboard.wait(2);
  /** Share of the balcony's floor under the media box. */
  const covered = () =>
    dashboard.card((card) => {
      const outline = card.home.outlineOf('balkon');
      const { camera } = card.scene.renderer;
      const [box] = card.viewport.obstacles;
      const inside = (x, z) =>
        outline.reduce((odd, [ax, az], i) => {
          const [bx, bz] = outline.at(i - 1);
          return az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax ? !odd : odd;
        }, false);
      const [xs, zs] = [0, 1].map((i) => outline.map((point) => point[i]));
      let [all, hidden] = [0, 0];
      for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.1)
        for (let z = Math.min(...zs); z < Math.max(...zs); z += 0.1) {
          if (!inside(x, z)) continue;
          const [left, top] = camera.project(x, 0, z);
          all++;
          if (left > box.left && left < box.right && top > box.top && top < box.bottom) hidden++;
        }
      return hidden / all;
    });
  expect(await covered()).toBeLessThan(0.03);

  const view = () => dashboard.card((card) => card.scene.cameraState);
  const before = await view();
  await dashboard.card((card) => card.roomPanel.open('wohnzimmer'));
  await dashboard.wait(2);
  expect((await view()).zoom).toBe(1);
  await dashboard.card((card) => card.roomPanel.close());
  await dashboard.wait(2);
  expect(await view()).toEqual(before);
});
