# Music Assistant Cover Flow — Home Assistant Add-on

An immersive **WebGL 3D Cover Flow** browser for **Music Assistant**, running directly inside Home Assistant via **Ingress** with a built-in same-origin reverse proxy for `/ws` and `/imageproxy` (zero CORS issues for WebGL textures).

## Configuration

| Option | Description |
| --- | --- |
| `music_assistant_url` | Base URL of your Music Assistant server (for example `http://homeassistant.local:8095`, `http://192.168.1.10:8095`, or the internal HA add-on hostname `http://d5369777-music-assistant:8095`). |
| `access_token` | Optional Music Assistant long-lived access token (generate one in Music Assistant → *Profile → Long-lived tokens* if authentication is enabled). |

## Tips

- Toggle **Show in sidebar** on the Add-on info page for one-click access right next to Music Assistant.
- Press **`S`** on a keyboard to toggle **Ambient Standby Mode** immediately, or configure the idle delay, **Auto / Vinyl / CD** disc format, and 3D stage parameters in **Settings** (gear icon in the top-right bar).
