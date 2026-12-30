# Changelog

## 22.11.2

- Changed: the 3D view starts a little smaller and slightly turned, so that the media box leaves the balcony free.

## 22.11.1

- Changed: the four posters on the 3D view are almost 30 % larger, so that they can be seen better.

## 22.11.0

- New: today's ten most popular movies and shows from Seerr. The yellow **Trending** button on the media card of the details page opens them. A tap on a title shows what it is about and asks before requesting it, for shows you pick the seasons. Titles that are already requested or in the library are marked.
- New: while nothing is playing, the media box of the 3D view shows four of these titles that are not in the library yet, and softly changes to the next four every three minutes. A tap anywhere on it opens the lists.
- New: the option `seerr_url` adds a button that opens Seerr in the browser.
- **To use this, update the integration once by hand:** copy `custom_components/wohnung_3d` (version 1.1.0) and restart Home Assistant, see [automatic updates](https://github.com/FilkCH/home3Dashboard/blob/main/docs/automatic-updates.md), steps 2 and 3. It needs Seerr 3.2 or newer and Home Assistant's own Seerr integration.

## 22.10.0

- New: the media box shows how far a track is and has a volume slider, also on the details page. Drag the line to jump, if the player allows it. If a player cannot do it, another one of the same TV does, and a remote control gets buttons for louder and quieter.
- New: a rain warning like "Rain from 16:00" takes the place of the weather condition up to 12 hours before it rains or snows. It needs a weather service with an hourly forecast.
- New: undo in arrange mode, step by step. Changes from other devices stay.
- New: an arrangement saved on one device appears on the others at once, without a reload.
- Changed: arrange mode ends by itself after five minutes without a touch, so that the screen can go idle and dim at night.
- Changed: less work while nothing happens. New temperatures no longer draw the home again, the sound system rests between the beeps of the alarm, and changes in Home Assistant are searched only once.
- Fixed: automatic updates stopped for good when GitHub refused a single request. **This part does not update itself:** copy `custom_components/wohnung_3d` once more and restart Home Assistant, see [automatic updates](https://github.com/FilkCH/home3Dashboard/blob/main/docs/automatic-updates.md), steps 2 and 3.
- Fixed: a slider in the room panel that was dragged back to where it began no longer followed the lights.
- Fixed: users who may not save for everybody lost their arrangement with the next load.
- Fixed: a gradient lamp with fewer than five color segments stopped the 3D view.
- Fixed: a room name with a special character like "(" stopped the whole card. A mistake in one part no longer stops the others.
- Fixed: a cover that did not load once stayed missing on the TV until the next track.

## 22.9.0

- New: two cats live in the 3D view, a small black one and a big gray and white tabby. They wander, sleep on sofas, beds and the floor, eat, drink, wash, look out of the window, and play with a ball or with each other. From 00:00 to 06:00 they sleep. A touch on the screen wakes them for a few seconds of nonsense, whatever else it does. `cats: false` switches them off.
- New: cat bowls stand in the living room next to the kitchen. Arrange mode moves them.

## 22.8.0

- New: a second page with details. Pull or tap the handle at the right edge. It shows climate and CO₂ of every room with the last 24 hours, the weather by the hour, how long the lights were on, what was played, and all values of the server. Tap a room, or "7 days" on a card, for the last seven days. Swipe right to go back; after a minute without a touch the 3D view returns by itself. `details: false` hides it.
- Changed: the home turns more smoothly, with the same picture. Light and shadows are no longer calculated for surfaces hidden behind others.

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
