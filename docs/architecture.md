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

**… change what arrange mode saves?** The layout is one object with `pos`, `furn`, `clim` and `swap`. `core/merge-layouts.js` combines the versions of several devices, and undo uses it too. After a change by the user call `this.card.arrange.changed()`.

**… move a wall?** `apartment/floorplan.js`, all sizes in metres.

**… add an option?** Read it with `this.config.my_option`, put a default into `src/config.js`, describe it in `docs/options.md`.

**… teach the cats something new?** Their looks and sizes are in `apartment/cats.js`. A pose is one entry in `src/features/cats/poses.js`. What they do is a generator function in `routines.js`, built from steps like `cat.follow()`, `cat.jump()` and `cat.rest()`. Give it a weight in `LIKES` in `cats.js`, or add it to `ANTICS` for the moment after a touch. `perches` in the furniture catalog says where they can lie.

**… add a preview scene?** One entry in `preview/scenes.js`.

**… add a card to the details page?** Create a class that extends `DetailCard` in `src/features/details/cards/`, add it to the list in `details.js` and give it a place in `details.css`. `load()` reads Home Assistant's history, `render()` returns HTML, `week()` describes the view with seven days.

## Drawing

Nothing is drawn while nothing changes, which saves power on a screen that is always on. After a change, call `this.scene.requestFrame()`. The cats move all the time, so they call `requestSmallFrame()`: it draws only the small areas around them again (`drawMoving()` in `renderer.js`), which gives the same picture for a fraction of the work. They ask for fewer pictures while they rest, and for none while nobody can see them. The weather in the background is the exception: it moves ready-made pictures with CSS, without drawing the 3D scene again.

Every picture starts with a quick pass that only stores depth. After that, light and shadows are calculated once per pixel, not also for floors and ground hidden behind walls.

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
- `seerr.py` reads what is trending and requests it, with the address and key of Home Assistant's own Seerr integration. The card asks it through `wohnung_3d/trending` and `wohnung_3d/request`, because that integration has no action for trending titles.
- `reload.js` runs on every page of Home Assistant and reloads open dashboards. It is not part of the card, so it also rescues a tablet on which a version of the card does not start.

The names `wohnung-3d-package.zip` and the paths inside it are what the integration looks for. A changed integration needs a higher `version` in its `manifest.json` and a note in the changelog, because it does not update itself.
