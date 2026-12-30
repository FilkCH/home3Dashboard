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
| `tv`              | automatic                  | Player shown on the TV in the plan, for example `media_player.tv`, a list, or `false` to keep it dark                                        |
| `adguard`         | automatic                  | Protection switch, or `false` to hide it                                                                                                     |
| `details`         | `return_seconds: 60`       | Second page with details, see below, or `false` to hide it                                                                                   |
| `cats`            | asleep 00:00 to 06:00      | Two cats in the 3D view, see below, or `false` for none                                                                                      |
| `seerr_url`       | none                       | Address of Seerr, for example `http://homeserver:5055`, for the button that opens it in the browser                                          |
| `cards`           | none                       | Your own widgets below the clock                                                                                                             |
| `max_dpr`         | `2`                        | Use `1` on a slow tablet                                                                                                                     |
| `height`          | fills the screen           | For example `700px`                                                                                                                          |

## Weather, climate, media, AdGuard

All four need their Home Assistant integration. The card finds the entities by itself.

- **Weather:** the first `weather.*` entity, today plus five days. If rain or snow is likely within 12 hours, its start takes the place of the condition, for example "Rain from 16:00". This needs an hourly forecast.
- **Temperature and CO2:** Netatmo sensors first, matched by the area in Home Assistant, then by name. The Netatmo outdoor module goes to the balcony. To correct a match, open arrange mode, choose the room and pick the sensor. CO2 dot: green below 1000 ppm, yellow from 1000, red from 1500.
- **Kitchen, Bathroom, Bathroom 2** appear only when they have a sensor.
- **Media:** shows what is playing or paused. With several players, tap the player name to switch. Drag the line to jump within a track. The volume slider appears if the player, or another one of the same TV, can set it; a remote control gets two buttons instead. On phones the volume is on the details page.
- **AdGuard:** 5, 30 or 60 minutes, or until you turn it back on. Timed pauses are ended by AdGuard Home itself. If only the open-ended choice appears, your Home Assistant has no `adguard.pause_protection` action yet.

## Trending movies and shows

The yellow **Trending** button on the media card of the details page opens today's ten most popular movies and shows from Seerr. While nothing is playing, the media box of the 3D view shows four of them that are not in the library yet; a tap on it opens the same lists, and every three minutes the next four fade in.

- Tap a title to read about it and request it. For shows, pick one or more seasons.
- Requests are made with the API key of Home Assistant's Seerr integration. Seerr treats them like requests of its first administrator, so they are approved at once.
- The lists are read again every 30 minutes while they are needed.
- It needs Seerr 3.2 or newer, the **Seerr** integration of Home Assistant, and our own integration in version 1.1.0 or newer, see [automatic updates](automatic-updates.md). The API key stays in Home Assistant. The tablet loads the posters from image.tmdb.org.

## Details page

Pull the handle at the right edge to the left, or tap it. A swipe on the 3D view itself turns the home, therefore the handle. Swipe right or tap **3D view** to go back.

- **Air and climate:** every room with a temperature or CO₂ sensor, with the last 24 hours.
- **Weather:** the next 24 hours, if your weather service has an hourly forecast, and the next days.
- **Lights:** lamps on and hours on today for each room.
- **Media:** what is playing and what was played today. Songs in a row become one entry.
- **Server:** all values that were found, also those the 3D view leaves out.

Tap a room, or **7 days** on a card, for the last seven days. Touch a curve to read its values.

The curves come from Home Assistant's own history, which it keeps for 10 days unless you changed that. Entities that you excluded from the recorder have none. After 60 seconds without a touch the 3D view returns, also with `idle_seconds: 0`:

```yaml
details:
  return_seconds: 120 # 0 = stay until you go back
```

## Room colors

The button with the wind symbol colors the floors: first by CO₂, then by temperature, then off. It needs at least one climate sensor.

- **CO₂:** green up to 600 ppm, yellow at 1000, red from 1500.
- **Temperature:** blue at 16 °C and below, pale at 21 °C, orange from 26 °C.
- Rooms without a sensor turn gray. The living room and the kitchen share a floor, so with a sensor in each it shows their average.
- The colors stay when the dashboard goes idle. Each device remembers its choice.

## TV in the plan

The TV shows the cover of what is playing and lights up the room in its colors. Tap it to pause or resume. Without a cover it shows the title, and without a title just a colored picture. While paused the picture is darker, with a play sign.

The card looks for a Chromecast, a player of the type TV, or one with "TV" or "Fernseher" in its name. Speakers are left out, and so are players in another room of the plan. If it picks the wrong one, set it yourself. With several, for example the TV and the box connected to it, the one that is playing is shown:

```yaml
tv:
  - media_player.living_room_tv
  - media_player.apple_tv
```

**Apps on the TV itself:** Google Cast only reports what is cast from a phone. For films and series that run in an app on the TV or Chromecast, add these integrations in Home Assistant:

- **Plex, Jellyfin or Emby**, whichever server the film comes from: poster, title, playing or paused. The card recognizes the player when its name contains the name of the Chromecast, for example "Plex (Plezy - Living room)". It also does when the app is open on the TV, according to Android TV Remote, and nothing else is playing from the server.
- **Android TV Remote:** lets a tap and the buttons at the bottom left control the film when the player above cannot. It does not know what is playing, so apps like YouTube appear with their name. On the home screen the TV stays dark.

A tap does not control the TV while it is off or if its player cannot be paused. With several TVs in the plan, the first one shows the picture.

## Cats

Two cats live in the 3D view. By day they wander, nap on sofas, beds, rugs and the floor, eat, drink, wash, look out of the window, and play alone or together. From 00:00 to 06:00 they sleep. A touch on the screen wakes cats that sleep or sit around: they do something funny for a few seconds and go back to what they were doing. The touch still does what it is meant for.

They walk around furniture, also after it was moved. In arrange mode you can move their bowls; if you remove them, they come back with the next load. The cats stay still when the device asks for reduced motion, and pause while the details page is open.

```yaml
cats:
  sleep_from: '23:00'
  sleep_to: '07:00'
```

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
