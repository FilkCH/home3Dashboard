# Changelog

## 22.9.0

- New: large touch screens show everything larger, so a 2400 × 1600 wall tablet looks the same at every display scaling. Computers with a mouse and upright phones keep their sizes.
- New: on a slow device the home turns at a lower resolution to stay smooth, and is sharp again as soon as it stands still.
- Changed: larger texts and touch areas in the server, sun path and music boxes. The buttons at the top right show their names where there is room.
- Fixed: on landscape screens less than 1000 pixels wide the home was tiny and room signs lay on top of each other.

## 22.7.0

- New: films and series that run in an app on the TV itself appear on the TV in the plan with poster and title, through the Plex, Jellyfin or Emby integration. With the Android TV Remote integration, a tap and the buttons at the bottom left control them, and other apps like YouTube appear with their name.
- Fixed: the TV in the plan stayed dark when its room has another name in Home Assistant.

## 22.6.0

- New: a button at the top right colors the rooms by CO₂ or temperature, so a stuffy room can be seen from afar. Rooms without a sensor turn gray.
- Changed: the CO₂ dot on the room signs turns red from 1500 ppm instead of 2000, like the room colors.

## 22.5.0

- New: the TV in the plan shows the cover of what is playing and lights up the room in its colors. A tap pauses or resumes. Without a cover it shows the title. The option `tv` sets the player, `tv: false` keeps the TV dark.
- Changed: the TV in the plan is about a quarter larger.

## 22.4.0

- Changed: at night the screen gets half as bright instead of near black. The home, the weather and its background stay visible. `dim: 0.95` under `night` brings back the near-black screen.
- Changed: `tablet-night.yaml` lowers the tablet's backlight to 90 instead of 1. An automation made from it has to be changed by hand.
- New: a faint version number at the bottom left.
- Changed: the sun and moon at the top right are 25% bigger.

## 22.3.0

- New: Home Assistant can install new versions by itself, with a button to go back to the version before. Needs to be [set up once](https://github.com/FilkCH/home3Dashboard/blob/main/docs/automatic-updates.md).
- Fixed: changes to the arrangement made on several devices no longer overwrite each other. Opening arrange mode loads the latest arrangement.
- Includes the weather and forecast fixes of 22.2.1.

## 22.2.1

- Fixed: weather and forecast stayed missing until a reload when the weather was unavailable, or did not exist yet, while the card loaded.
- Fixed: the forecast stopped updating after the weather integration restarted.

## 22.2.0

- New: the background hints at the weather with faint clouds, fog, rain, snow and wind. `weather_effects: false` switches it off.
- Clouds, rain and fog now dim the sun and moon at the top right.

## 22.1.0

- New: sun and moon at the top right. The sun has its current color, the moon its current phase. `sun_moon: false` hides them.

## 22.0.0

Restructured into small modules. Looks and behaves like version 21; the saved arrangement stays.

- Fixed: `server: false` stopped the whole card from loading.
- New: live preview with ready-made scenes, unit and browser tests, picture comparison between versions.

## 21

First version in this repository. Earlier versions were built without version control.
