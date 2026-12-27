# Install in Home Assistant

You need access to Home Assistant's `config` folder.

- **Home Assistant in Docker:** it is the folder on your server that is mounted to `/config` in the container.
- **Home Assistant OS:** use the **File editor** or **Samba share** app.

1. **Back up** Home Assistant, or at least the `config` folder.
2. **Copy the files** from the `config` folder in `wohnung-3d-package.zip` into yours:
   - `www/wohnung-3d/wohnung-3d.js`
   - `themes/wohnung-nacht.yaml`
3. **Check `configuration.yaml`.** The default file already contains this. If it is missing, add it:
   ```yaml
   frontend:
     themes: !include_dir_merge_named themes
   ```
4. **Restart Home Assistant.** It only picks up a new `www` folder after a restart.
5. **Register the card.** Settings > Dashboards > three-dot menu > Resources > Add resource:
   - URL: `/local/wohnung-3d/wohnung-3d.js?v=22`
   - Type: JavaScript module
6. **Create the dashboard.** Settings > Dashboards > Add dashboard > New dashboard from scratch. Open it, choose Edit, then three-dot menu > Raw configuration editor. Replace the content with `dashboard.yaml` and save.
7. **Reload** the page on the tablet.

No Resources entry in the menu? Turn on Advanced mode in your user profile.

## Update

New versions can [install themselves](automatic-updates.md). By hand: replace `www/wohnung-3d/wohnung-3d.js` and raise the number at the end of the resource URL (`?v=23`, `?v=24` …). Your arrangement is stored in Home Assistant and stays.

## Use

| Action                              | Result                                                              |
| ----------------------------------- | ------------------------------------------------------------------- |
| Tap a room or its switch            | Room on or off                                                      |
| Tap the room name, or hold the room | Brightness, white tone, color, scenes, single lights                |
| Drag / pinch                        | Rotate / zoom                                                       |
| Arrows icon, top right              | Arrange mode: drag lights and furniture, swap Büro and Schlafzimmer |
| Arrange mode: tap furniture         | Rotate to any angle, resize or remove it                            |
| Arrange mode: tap a light strip     | Rotate it to any angle                                              |
| Arrange mode: bottom bar            | Add furniture to the chosen room                                    |

## Problems

- **"Custom element doesn't exist":** open `<HA_URL>/local/wohnung-3d/wohnung-3d.js`. A 404 means the file is in the wrong place or Home Assistant was not restarted.
- **Old version after an update:** raise the number at the end of the resource URL (for example `?v=23`) and reload the page.
- **Undo everything:** delete the dashboard, the resource and the two files.

Font: TeX Gyre Adventor, GUST Font License.
