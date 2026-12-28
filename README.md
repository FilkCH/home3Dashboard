# home3Dashboard

[![Moving preview of the 3D dashboard. Click to watch the film on YouTube.](docs/images/film.webp)](https://www.youtube.com/watch?v=0yWgGJei8Mo)

A 3D map of our apartment as a Home Assistant dashboard. Tap a room to switch its lights; sun, shadows, weather, climate, media, the TV, AdGuard and the server are live. Two cats live in it, too.

Plain JavaScript and WebGL 2, no framework and no runtime dependencies.

## Start

```bash
npm install
npm run dev      # live preview with sample data, no Home Assistant needed
npm run build    # dist/wohnung-3d.js, dist/preview.html and the package to install
```

`dist/preview.html` opens with a double click and can be sent to others.

| Command                | What it does                                                                      |
| ---------------------- | --------------------------------------------------------------------------------- |
| `npm test`             | Unit tests, less than a second                                                    |
| `npm run test:browser` | Uses the built card like a person would, about a minute                           |
| `npm run compare`      | Pictures of 24 situations, before and after your change (against the last commit) |
| `npm run format`       | Formats all files                                                                 |
| `npm run check`        | Everything GitHub checks as well                                                  |

The browser tests need a browser once: `npx playwright install chromium`.

The automatic updates are tested in a real Home Assistant, which needs Python 3.14:

```bash
pip install -r tests/integration/requirements.txt
python -m pytest
```

## Release a version

1. Raise `version` in `package.json` and describe the version in `CHANGELOG.md`.
2. Once that is on `main`: GitHub > Actions > Release > Run workflow.

It runs the check again and publishes `wohnung-3d.js` and `wohnung-3d-package.zip` as a GitHub release. Home Assistant [installs it](docs/automatic-updates.md) within 15 minutes. A version can only be published once.

## Where is what?

```text
apartment/       the floor plan, rooms, lamps and default furniture of this home
src/
  card.js        wires everything together, the interface to Home Assistant
  features/      one folder per feature with its logic and CSS
  scene/         connects the home with the 3D engine: lamp colors, camera
  engine/        WebGL: renderer, camera, light, shadows, models, shaders
  core/          home model and small helpers
  ha/            reading Home Assistant's registries, saving the layout
  i18n/          texts in English and German
  styles/        base styles, controls, fonts, order of all CSS files
preview/         preview page, scenes and a simulated Home Assistant
homeassistant/   dashboard YAML, theme, tablet automation, connection check, automatic updates
tests/           unit tests, browser tests, picture comparison, tests of the automatic updates
docs/            installation, options, architecture
```

- [Installation](docs/install.md)
- [Automatic updates](docs/automatic-updates.md)
- [All options](docs/options.md)
- [Architecture and how to change things](docs/architecture.md)
- [Changelog](CHANGELOG.md)

## Names that must stay

`wohnung-3d.js`, the element `wohnung-3d-card` and the storage key `wohnung3d_layout` are used by installed dashboards. Renaming them loses the arrangement or breaks the dashboard.

Font: TeX Gyre Adventor, [GUST Font License](https://www.gust.org.pl/projects/e-foundry/licenses).
