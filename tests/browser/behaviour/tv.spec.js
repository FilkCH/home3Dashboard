import { expect, test } from '../dashboard.js';

const TV = 'media_player.tv';
const picture = (color) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><rect width="160" height="90" fill="${color}"/></svg>`)}`;
const playing = (attributes) => ({ [TV]: { state: 'playing', attributes } });

/** Middle of the screen on the page. */
const screenPosition = (dashboard) =>
  dashboard.card((card) => {
    const points = card.tv.screen.corners.map((corner) => card.scene.renderer.camera.project(...corner));
    return [0, 1].map((axis) => points.reduce((sum, point) => sum + point[axis], 0) / 4);
  });
const tapTv = async (dashboard) => {
  await dashboard.page.mouse.click(...(await screenPosition(dashboard)));
  await dashboard.wait(0.5);
};
/** Average color of what the TV shows, null = off */
const shownColor = (dashboard) =>
  dashboard.card((card) => {
    const canvas = card.scene.renderer.screenPicture;
    if (!canvas) return null;
    const { data } = canvas.getContext('2d').getImageData(canvas.width / 8, canvas.height / 8, 1, 1);
    return [...data].slice(0, 3);
  });

test('a tap on the TV pauses and resumes, and leaves the lights alone', async ({ dashboard }) => {
  await dashboard.open({ states: { [TV]: 'playing' } });
  await tapTv(dashboard);
  await tapTv(dashboard);
  expect(await dashboard.calls()).toEqual([
    ['media_player', 'media_pause', { entity_id: TV }],
    ['media_player', 'media_play', { entity_id: TV }],
  ]);
});

test('the TV shows the cover, the next one, and goes dark when switched off', async ({ dashboard }) => {
  await dashboard.open({ states: { [TV]: 'off' } });
  expect(await shownColor(dashboard)).toBeNull();
  await dashboard.setStates(playing({ entity_picture: picture('#f00') }));
  await expect.poll(() => shownColor(dashboard)).toEqual([255, 0, 0]);
  await dashboard.setStates(playing({ entity_picture: picture('#00f') }));
  await expect.poll(() => shownColor(dashboard)).toEqual([0, 0, 255]);
  await dashboard.setStates({ [TV]: 'off' });
  expect(await shownColor(dashboard)).toBeNull();
});

test('without a cover, or with a broken one, the TV shows the title', async ({ dashboard }) => {
  await dashboard.open({ states: { [TV]: 'playing' } });
  const titleColor = await shownColor(dashboard);
  expect(titleColor).not.toBeNull();
  await dashboard.setStates(playing({ entity_picture: picture('#f00') }));
  await expect.poll(() => shownColor(dashboard)).toEqual([255, 0, 0]);
  await dashboard.setStates(playing({ entity_picture: 'data:image/png;base64,broken' }));
  await expect.poll(() => shownColor(dashboard)).toEqual(titleColor);
});

test('a cover that did not load is tried again', async ({ dashboard, page }) => {
  let requests = 0;
  await page.route('http://home.test/cover.svg', (route) =>
    ++requests < 3
      ? route.fulfill({ status: 503 })
      : route.fulfill({
          contentType: 'image/svg+xml',
          headers: { 'Access-Control-Allow-Origin': '*' },
          body: decodeURIComponent(picture('#0f0').split(',').slice(1).join(',')),
        }),
  );
  await dashboard.open({ states: { [TV]: 'off' } });
  await dashboard.setStates(playing({ entity_picture: 'http://home.test/cover.svg' }));
  await expect.poll(() => requests).toBe(1);
  await expect.poll(() => shownColor(dashboard)).not.toBeNull(); // the title
  await dashboard.wait(6);
  await expect.poll(() => requests).toBe(2);
  await expect.poll(() => dashboard.card((card) => card.tv.failures.count)).toBe(2);
  await dashboard.wait(21);
  await expect.poll(() => shownColor(dashboard)).toEqual([0, 255, 0]);
  await dashboard.wait(600);
  expect(requests).toBe(3);
});

test('a TV that is off or cannot pause is not controlled', async ({ dashboard }) => {
  await dashboard.open({ states: { [TV]: 'off' } });
  await tapTv(dashboard);
  await dashboard.setStates(playing({ supported_features: 0 }));
  await tapTv(dashboard);
  expect((await dashboard.calls()).filter(([domain]) => domain === 'media_player')).toEqual([]);
});

test('the option chooses the player or switches the TV off', async ({ dashboard }) => {
  await dashboard.open({ config: { tv: 'media_player.wohnzimmer' } });
  await tapTv(dashboard);
  expect(await dashboard.lastCall()).toEqual([
    'media_player',
    'media_pause',
    { entity_id: 'media_player.wohnzimmer' },
  ]);
});

test('tv: false keeps the TV dark', async ({ dashboard }) => {
  await dashboard.open({ config: { tv: false }, states: { [TV]: 'playing' } });
  expect(await shownColor(dashboard)).toBeNull();
});

test('the picture moves with the TV and survives a lost graphics context', async ({ dashboard }) => {
  await dashboard.open({ states: { [TV]: 'playing' } });
  const before = await dashboard.card((card) => card.tv.screen.corners);
  await dashboard.card((card) => {
    const tv = card.home.furniture.find((item) => item.type === 'tv');
    card.home.setPosition(tv, 3, 4, 1);
    card.scene.rebuild();
  });
  const after = await dashboard.card((card) => card.tv.screen);
  expect(after.corners).not.toEqual(before);
  expect(after.normal[2]).toBeCloseTo(1);
  const error = await dashboard.card((card) => {
    card.scene.renderer.init();
    card.scene.renderer.draw();
    return card.scene.renderer.gl.getError();
  });
  expect(error).toBe(0);
});

test('a home without a TV still works', async ({ dashboard }) => {
  await dashboard.open({ states: { [TV]: 'playing' } });
  await dashboard.card((card) => {
    card.home.furniture = card.home.furniture.filter((item) => item.type !== 'tv');
    card.scene.rebuild();
  });
  await dashboard.page.mouse.click(...(await dashboard.pointOn(1.6, 4.6)));
  await dashboard.wait(0.5);
  expect((await dashboard.lastCall())[0]).toBe('light');
});

test('a film in an app on the TV shows its poster, and a tap pauses it through the remote', async ({
  dashboard,
}) => {
  const [session, remote] = ['media_player.plex_session', 'media_player.tv_remote'];
  await dashboard.open({ states: { [TV]: 'off' } });
  await dashboard.page.evaluate((s) => {
    const { homeAssistant } = window.preview;
    homeAssistant.entities = { ...homeAssistant.entities, [s]: { platform: 'plex' } };
  }, session);
  await dashboard.setStates({
    [remote]: {
      state: 'on',
      attributes: { device_class: 'tv', app_name: 'com.sample.app', supported_features: 16433 },
    },
    [session]: {
      state: 'playing',
      attributes: {
        friendly_name: 'Plex (Sample app - TV)',
        entity_picture: picture('#0f0'),
        supported_features: 0,
      },
    },
  });
  await expect.poll(() => shownColor(dashboard)).toEqual([0, 255, 0]);
  await tapTv(dashboard);
  expect(await dashboard.lastCall()).toEqual(['media_player', 'media_pause', { entity_id: remote }]);

  // the card at the bottom left uses the remote as well
  await dashboard.setStates({ 'media_player.wohnzimmer': 'off' });
  await expect(dashboard.$('.track b')).toHaveText('Plex (Sample app - TV)');
  for (const [button, service] of [
    ['play-pause', 'media_pause'],
    ['next', 'media_next_track'],
    ['previous', 'media_previous_track'],
  ]) {
    await dashboard.click(`[data-media=${button}]`);
    expect(await dashboard.lastCall()).toEqual(['media_player', service, { entity_id: remote }]);
  }
  await dashboard.setStates({ [session]: 'paused' });
  await dashboard.click('[data-media=play-pause]');
  expect(await dashboard.lastCall()).toEqual(['media_player', 'media_play', { entity_id: remote }]);
});

test('buttons stay disabled when no player can do it', async ({ dashboard }) => {
  await dashboard.open({ states: { [TV]: 'off' } });
  await dashboard.setStates({
    'media_player.wohnzimmer': { state: 'playing', attributes: { supported_features: 0 } },
  });
  for (const button of ['previous', 'play-pause', 'next'])
    await expect(dashboard.$(`[data-media=${button}]`)).toBeDisabled();
});
