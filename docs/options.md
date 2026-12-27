# Options

All options go into the card's YAML. Everything has a default, so none is required.

| Option            | Default                    | Meaning                                                                                                                                      |
| ----------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `language`        | `en`                       | `en`, `de`, or `auto` to follow Home Assistant                                                                                               |
| `kiosk`           | `true`                     | Hide Home Assistant's top bar and sidebar on this dashboard                                                                                  |
| `night`           | 23:00 to 07:00, `dim: 0.5` | Half as bright when idle at night; `dim: 1` = fully black, `night: false` = off                                                              |
| `sun_arc`         | `true`                     | Path of the sun, bottom right                                                                                                                |
| `sun_moon`        | `true`                     | Sun or moon, top right below the buttons                                                                                                     |
| `weather_effects` | `true`                     | Clouds, fog, rain, snow and wind in the background                                                                                           |
| `server`          | automatic                  | Own sensors, see below, or `false` to hide it                                                                                                |
| `daylight`        | `true`                     | Sky, sunlight and shadows by time of day; `false` = always the night look                                                                    |
| `idle_seconds`    | `10`                       | This many seconds after the last touch the switches hide, the labels shrink and the sun returns to now; `0` = never. Replaces `idle_minutes` |
| `weather`         | first weather entity       | For example `weather.home`                                                                                                                   |
| `rooms`           | automatic                  | Fixed sensors, for example `rooms: {buero: {temperature: sensor.x, co2: sensor.y}}`                                                          |
| `media_players`   | all                        | List of players to show                                                                                                                      |
| `adguard`         | automatic                  | Protection switch, or `false` to hide it                                                                                                     |
| `vacuum`          | automatic                  | For example `vacuum.x40`, or `false` to hide it                                                                                              |
| `cards`           | none                       | Your own widgets below the clock                                                                                                             |
| `max_dpr`         | `2`                        | Use `1` on a slow tablet                                                                                                                     |
| `height`          | fills the screen           | For example `700px`                                                                                                                          |

## Weather, climate, media, AdGuard

All four need their Home Assistant integration. The card finds the entities by itself.

- **Weather:** the first `weather.*` entity, today plus five days.
- **Temperature and CO2:** Netatmo sensors first, matched by the area in Home Assistant, then by name. The Netatmo outdoor module goes to the balcony. To correct a match, open arrange mode, choose the room and pick the sensor. CO2 dot: green up to 1000 ppm, yellow above, red above 2000.
- **Kitchen, Bathroom, Bathroom 2** appear only when they have a sensor.
- **Media:** shows what is playing or paused. With several players, tap the player name to switch.
- **AdGuard:** 5, 30 or 60 minutes, or until you turn it back on. Timed pauses are ended by AdGuard Home itself. If only the open-ended choice appears, your Home Assistant has no `adguard.pause_protection` action yet.

## Robot vacuum

Appears as soon as Home Assistant has a vacuum. The room it is cleaning gets a bright outline, rooms still to do a dark one. The robot stands somewhere in the right room, not at its exact position.

- **Send it:** tap the robot or its button at the top right, then tap rooms on the map or in the list, then **Clean**. While this panel is open, taps switch no lights.
- **Station:** arrange mode > choose the room > add **Vacuum station** and drag it into place. The open side is the front.
- **Match rooms:** done by name. To correct it, open arrange mode, choose the room and pick the **Vacuum room**. Check this again after creating a new map in the vacuum's app, because the rooms may get new numbers.
- A room that the plan does not have is shown by name only.

| Connected through                                                      | Send to rooms                                                        | Shows the current room |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------- | ---------------------- |
| [Dreame Vacuum](https://github.com/Tasshack/dreame-vacuum) (community) | Yes                                                                  | Yes                    |
| Matter and others with `vacuum.clean_area`                             | Yes, after **Map vacuum segments to areas** in the entity's settings | No                     |

## Daylight

The card calculates the sun from the location set in Home Assistant (Settings > System > General) and the clock of the device. The balcony faces south. The balcony above it, same shape, blocks high sun but is never drawn. Cloudy or rainy weather softens the direct sun.

## Weather in the background

Faint clouds, fog, rain, snow, hail, gusts and a soft glow of lightning move behind the home, by the current condition of the weather entity. Gusts also appear in any other weather from 25 km/h of wind. Nothing moves when it is clear and calm, at night with `dim` from 0.8, or when the device asks for reduced motion. On a slow tablet, `weather_effects: false` saves power.

## Sun and moon (top right)

By day the sun in the color it has at its current height: red at the horizon, golden, then nearly white in summer at noon. At dusk the moon takes its place and shows its real phase, as seen from the northern hemisphere. It is there all night, also while the real moon is below the horizon. Dragging the sun path changes it too. Hidden with `daylight: false`, without a location, in arrange mode and while a room panel is open.

## Full screen

The card hides Home Assistant's top bar and sidebar. **Hold the clock for one second** to show or hide them; each device remembers its choice. Show them first when you want to edit the dashboard or open the second view.

## Night

Between 23:00 and 07:00 the screen fades to half its brightness after the idle time. The home and the weather stay visible. `dim` sets how much: 0 = not at all, 1 = fully black. From 0.8 only a faint clock stays. The first touch wakes it. It needs `idle_seconds` above 0. To lower the tablet's real backlight too, use the automation in `tablet-night.yaml`.

## Sun path and server (bottom right)

- **Sun path:** today's sunrise, sunset and daylight. Drag it to preview the light at any time; it returns to now when the dashboard goes idle. Needs the location set in Home Assistant.
- **Server:** found automatically through the **System Monitor** or **Glances** integration, plus **AdGuard Home** and **Portainer** if you have them. Home Assistant turns most System Monitor sensors off by default: open the integration, select its entities and enable **Processor use** and **Processor temperature**. A row reads "not enabled" until its sensor is on. Tap a value for its history.
- **Alarm:** the panel blinks red and beeps every 5 minutes when storage is low, or when CPU, temperature or memory is too high, a container has stopped or the server is unreachable for a minute. Tap the bell to mute the sound until the problem is solved. No beeps at night. Browsers only allow sound after the page has been touched once.
- Hidden on phones, in arrange mode and while a room panel is open.

- **Storage:** free space on `/srv/storage`, or the folder set as `server: {storage: /your/path}`. Home Assistant in Docker only sees mounted folders, so add this to its `docker-compose.yml` and recreate the container:

  ```yaml
  volumes:
    - /srv/storage:/srv/storage:ro
  ```

  Then enable **Disk free /srv/storage** and, for the bar, **Disk usage /srv/storage** in the System Monitor integration.

To choose sensors yourself or watch containers:

```yaml
server:
  # rows and their order: cpu, temperature, storage, memory, disk, network, blocked, containers
  show: [temperature, cpu, storage]
  cpu: sensor.your_cpu
  memory: sensor.your_memory
  disk: sensor.your_disk
  temperature: sensor.your_temperature
  storage: /srv/storage # folder whose free space is shown
  storage_warn: 50 # alarm at this many GB free or less
  beep_minutes: 5 # beep this often during an alarm, 0 = never
  beep_night: false # true = also beep during the night hours
  network_in: sensor.your_download
  network_out: sensor.your_upload
  containers: # any entity that reads on/running or off/exited
    - binary_sensor.emby
```
