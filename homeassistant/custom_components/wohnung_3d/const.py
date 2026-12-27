"""Names shared by all parts of the integration."""

from datetime import timedelta

DOMAIN = "wohnung_3d"
REPOSITORY = "FilkCH/home3Dashboard"
PACKAGE_NAME = "wohnung-3d-package.zip"
CHECK_INTERVAL = timedelta(minutes=15)

CARD_TYPE = "custom:wohnung-3d-card"
CARD_FILE = "www/wohnung-3d/wohnung-3d.js"
CARD_URL = "/local/wohnung-3d/wohnung-3d.js"
THEME_FILE = "themes/wohnung-nacht.yaml"

RELOAD_URL = "/wohnung_3d/reload.js"
SIGNAL_INSTALLED = "wohnung_3d_installed"
