# Architecture

## The idea

```text
Home Assistant ──hass──▶ card.js ──update()──▶ features ──▶ HTML and CSS
                            │                      │
                            ▼                      ▼
     apartment/ ──▶ core/home-model.js ──▶ scene/scene.js ──▶ engine/ (WebGL)
```

- **`card.js`** only wires things together. It has no logic of its own.
- **A feature** is one thing you can point at on the dashboard: `weather`, `media`, `room-panel`. It extends `Feature` and owns its folder.
- **The home model** knows what stands where. It knows neither HTML nor WebGL.
- **The engine** knows nothing about Home Assistant. It gets triangles, lights and a camera.
- **`apartment/`** is the only place that knows this home. Another home means another `apartment/` folder.

## Life of a feature

| Method             | When                                                              |
| ------------------ | ----------------------------------------------------------------- |
| `init()`           | Once, after the HTML exists                                       |
| `connect()`        | Every time the card enters the page                               |
| `update(previous)` | Home Assistant sent new states. Check first whether yours changed |
| `tick()`           | Every 5 seconds                                                   |
| `disconnect()`     | The card leaves the page: stop timers and subscriptions           |

Inside a feature, `this.hass`, `this.config`, `this.text`, `this.home`, `this.scene` and `this.$('.selector')` are available. Other features are reached by name through their public methods: `this.card.roomPanel.open('buero')`. Methods with `#` are private.

## How do I …?

**… change the look?** The CSS sits next to its feature: `src/features/labels/labels.css`. `styles/index.js` sets the order, later files win. States are classes with `is-` (`is-on`, `is-selected`); the size and mode of the whole card are classes on `.stage` (`narrow`, `medium`, `idle`, `night`, `day`, `arranging`).

**… add a widget?**

1. Create `src/features/my-widget/my-widget.js` with a class that extends `Feature`.
2. Add it to `src/features/index.js`.
3. Add its element to the template in `card.js`.
4. Add `my-widget.css` to `src/styles/index.js`.
5. Add its texts to `i18n/en.js` and `i18n/de.js`. A test checks that both have the same.
6. Give the simulated home some data in `preview/mock/`.

**… add a lamp?** Lamps added to Hue appear by themselves as a bulb in the middle of the room, ready to be dragged. For the right model, add a line to `apartment/lamps.js`.

**… add furniture to the catalog?** One entry in `FURNITURE_CATALOG`, `src/engine/models/furniture.js`. It is built from boxes and shows up in arrange mode.

**… move a wall?** `apartment/floorplan.js`, all sizes in metres.

**… add an option?** Read it with `this.config.my_option`, put a default into `src/config.js`, describe it in `docs/options.md`.

**… add a preview scene?** One entry in `preview/scenes.js`.

## Screen sizes

The wide layout is made for 1200 × 800 pixels. Larger touch screens and small landscape screens show the whole `.stage` enlarged or reduced with one CSS `transform` (`viewport/stage-scale.js`), so CSS sizes never need to know the device. Two things follow:

- `clientX`, `clientY` and `getBoundingClientRect()` count pixels of the screen. Use `this.card.viewport.positionOf(event)`, or divide by `this.card.viewport.scale`.
- `vh` and `vw` ignore the scale. Use percentages or `var(--stage-height)`.

## Drawing

Nothing is drawn while nothing changes, which saves power on a screen that is always on. After a change, call `this.scene.requestFrame()`. The weather in the background is the exception: it moves ready-made pictures with CSS, without drawing the 3D scene again.

While the camera moves, `scene/motion-quality.js` watches the time between frames and lowers the resolution on slow devices. The last picture is always drawn sharply.

Light is calculated on a grid of 8 cm cells on the floor. For every lamp the engine works out once which cells it reaches without a wall in between (`light-grid.js`). Switching or dimming then only mixes colors. Moving a lamp recalculates that one lamp. Sunlight through the windows works the same way; the hard sun shadows come from a shadow map.

## Publishing a new version

1. `npm run check`, and `npm run compare` if the look should not have changed.
2. Raise `version` in `package.json` and add a section to `CHANGELOG.md`.
3. Merge to `main`, then GitHub > Actions > Release > Run workflow. Home Assistant [installs it by itself](automatic-updates.md).

## Automatic updates

`homeassistant/custom_components/wohnung_3d` is a Home Assistant integration in Python, independent of the card.

- `coordinator.py` decides what to install. It keeps the installed and the previous version completely in Home Assistant's storage, so going back needs no download.
- `installer.py` writes the files, gives the card a new address (browsers would keep the old file otherwise) and updates the dashboard. If it is interrupted, the next check repeats it.
- `merge.py` compares the dashboard of the old version, the new version and the one in use. That is how own edits survive.
- `reload.js` runs on every page of Home Assistant and reloads open dashboards. It is not part of the card, so it also rescues a tablet on which a version of the card does not start.

The names `wohnung-3d-package.zip` and the paths inside it are what the integration looks for. A changed integration needs a higher `version` in its `manifest.json` and a note in the changelog, because it does not update itself.
