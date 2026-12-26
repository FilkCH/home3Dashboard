# Wohnung 3D for Home Assistant

## Install

You need access to Home Assistant's `config` folder.

- **Home Assistant in Docker:** it is the folder on your server that is mounted to `/config` in the container.
- **Home Assistant OS:** use the **File editor** or **Samba share** app.

1. **Back up** Home Assistant, or at least the `config` folder.
2. **Copy the files** from this package's `config` folder into yours:
   - `www/wohnung-3d/wohnung-3d.js`
   - `themes/wohnung-nacht.yaml`
3. **Check `configuration.yaml`.** The default file already contains this. If it is missing, add it:
   ```yaml
   frontend:
     themes: !include_dir_merge_named themes
   ```
4. **Restart Home Assistant.** It only picks up a new `www` folder after a restart.
5. **Register the card.** Settings > Dashboards > three-dot menu > Resources > Add resource:
   - URL: `/local/wohnung-3d/wohnung-3d.js?v=21`
   - Type: JavaScript module
6. **Create the dashboard.** Settings > Dashboards > Add dashboard > New dashboard from scratch. Open it, choose Edit, then three-dot menu > Raw configuration editor. Replace the content with `dashboard.yaml` and save.
7. **Reload** the page on the tablet.

No Resources entry in the menu? Turn on Advanced mode in your user profile.

## Use

| Action | Result |
| --- | --- |
| Tap a room or its switch | Room on or off |
| Tap the room name, or hold the room | Brightness, white tone, color, scenes, single lights |
| Drag / pinch | Rotate / zoom |
| Arrows icon, top right | Arrange mode: drag lights and furniture, swap Büro and Schlafzimmer |
| Arrange mode: tap furniture | Rotate to any angle, resize or remove it |
| Arrange mode: tap a light strip | Rotate it to any angle |
| Arrange mode: bottom bar | Add furniture to the chosen room |

## Weather, climate, media, AdGuard

All four need their Home Assistant integration. The card finds the entities by itself.

- **Weather:** the first `weather.*` entity, today plus five days.
- **Temperature and CO2:** Netatmo sensors first, matched by the area in Home Assistant, then by name. The Netatmo outdoor module goes to the balcony. To correct a match, open arrange mode, choose the room and pick the sensor. CO2 dot: green up to 1000 ppm, yellow above, red above 2000.
- **Kitchen, Bathroom, Bathroom 2** appear only when they have a sensor.
- **Media:** shows what is playing or paused. With several players, tap the player name to switch.
- **AdGuard:** 5, 30 or 60 minutes, or until you turn it back on. Timed pauses are ended by AdGuard Home itself. If only the open-ended choice appears, your Home Assistant has no `adguard.pause_protection` action yet.

## Daylight

The card calculates the sun from the location set in Home Assistant (Settings > System > General) and the clock of the device. The balcony faces south. The balcony above it, same shape, blocks high sun but is never drawn. Cloudy or rainy weather softens the direct sun.

## Full screen

The card hides Home Assistant's top bar and sidebar. **Hold the clock for one second** to show or hide them; each device remembers its choice. Show them first when you want to edit the dashboard or open the second view.

## Night

Between 23:00 and 07:00 the screen fades to near black after the idle time and shows only a faint clock. The first touch wakes it. It needs `idle_seconds` above 0. To lower the tablet's real backlight too, use the automation in `tablet-night.yaml`.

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
  storage: /srv/storage  # folder whose free space is shown
  storage_warn: 50       # alarm at this many GB free or less
  beep_minutes: 5        # beep this often during an alarm, 0 = never
  beep_night: false      # true = also beep during the night hours
  network_in: sensor.your_download
  network_out: sensor.your_upload
  containers:            # any entity that reads on/running or off/exited
    - binary_sensor.emby
```

## Options

| Option | Default | Meaning |
| --- | --- | --- |
| `language` | `en` | `en`, `de`, or `auto` to follow Home Assistant |
| `kiosk` | `true` | Hide Home Assistant's top bar and sidebar on this dashboard |
| `night` | 23:00 to 07:00, `dim: 0.95` | Near-black screen when idle at night; `dim: 1` = fully black, `night: false` = off |
| `sun_arc` | `true` | Path of the sun, bottom right |
| `server` | automatic | Own sensors as above, or `false` to hide it |
| `daylight` | `true` | Sky, sunlight and shadows by time of day; `false` = always the night look |
| `idle_seconds` | `10` | This many seconds after the last touch the switches hide, the labels shrink and the sun returns to now; `0` = never. Replaces `idle_minutes` |
| `weather` | first weather entity | For example `weather.home` |
| `rooms` | automatic | Fixed sensors, for example `rooms: {buero: {temperature: sensor.x, co2: sensor.y}}` |
| `media_players` | all | List of players to show |
| `adguard` | automatic | Protection switch, or `false` to hide it |
| `cards` | none | Your own widgets below the clock |
| `max_dpr` | `2` | Use `1` on a slow tablet |
| `height` | fills the screen | For example `700px` |

## Problems

- **"Custom element doesn't exist":** open `<HA_URL>/local/wohnung-3d/wohnung-3d.js`. A 404 means the file is in the wrong place or Home Assistant was not restarted.
- **Old version after an update:** raise the number at the end of the resource URL (`?v=22`).
- **Undo everything:** delete the dashboard, the resource and the two files.

Font: TeX Gyre Adventor, GUST Font License.
