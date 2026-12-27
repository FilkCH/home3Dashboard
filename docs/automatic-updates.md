# Automatic updates

A small integration in Home Assistant looks for a new release every 15 minutes and installs it: card, theme and dashboard. It works with Home Assistant OS and with Docker.

## Set up once

1. **Create a token on GitHub.** The repository is private, so Home Assistant needs permission to read it. Open [New fine-grained token](https://github.com/settings/personal-access-tokens/new):
   - Repository access: **Only select repositories** > `home3Dashboard`
   - Permissions: Repository permissions > **Contents: Read-only**
   - Expiration: as long as you like. Home Assistant asks for a new token when it has expired.
2. **Copy the integration.** Take `config/custom_components/wohnung_3d` from `wohnung-3d-package.zip` and put the folder into `custom_components` in Home Assistant's `config` folder. Create `custom_components` if it is missing.
3. **Restart Home Assistant.**
4. **Add it.** Settings > Devices & services > Add integration > **Wohnung 3D**, then paste the token.
5. **Reload** the page on the tablet one last time by hand. From then on it reloads by itself.

The card should already be installed as described in [install.md](install.md). The version that is in place then becomes the first one you can go back to.

## If a version misbehaves

Settings > Devices & services > Wohnung 3D > the device > **Go back to the previous version**. From a phone or computer this works even if the tablet shows nothing, and without internet.

The version you left is not installed again by itself. The next newer one is. To try the same version again, install it in the update dialog of the device.

You can go back one version, not several.

## What happens to your own changes

- **Dashboard:** only what differs between two versions is changed in your dashboard. Your own cards, options and views stay. If a new version changes the same place as you did, yours stays and a notification names the place. A dashboard kept in a YAML file is not changed.
- **Theme:** `themes/wohnung-nacht.yaml` is replaced. Put own colors into a theme with another name.
- **Arrangement:** is stored separately and not touched.

Every page that shows the dashboard reloads right after an update, also while somebody is using it. Other pages of Home Assistant and the dashboard editor do not.

## Good to know

- The integration does not update itself, because that needs a restart. If a release changes it, the changelog says so: repeat steps 2 and 3.
- The token is stored in Home Assistant's `.storage` folder, like all other passwords there, and is part of its backups. It can only read this one repository.
- No new version? Settings > System > Logs, search for `wohnung_3d`.
