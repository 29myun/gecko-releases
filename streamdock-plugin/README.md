# Gecko plugin for MiraBox Stream Dock

Connects [Gecko](https://geckostreamdeck.com)'s camera-based gesture and
facial-expression triggers to MiraBox Stream Dock devices, using the
[StreamDock Plugin SDK](https://sdk.key123.vip/guide/get-started.html)
(Elgato-compatible plugin protocol, `SDKVersion: 2`).

## Actions

| Action | On key press | On-key feedback |
|---|---|---|
| **Gesture Trigger** | Runs the bound gesture's Gecko function immediately | Flashes ✓ whenever Gecko detects the gesture on camera |
| **Expression Trigger** | Runs the bound expression's Gecko function immediately | Flashes ✓ whenever Gecko detects the expression |
| **Detection On/Off** | Pauses/resumes all of Gecko's camera detection | Key state mirrors Gecko's detection status |

Each Gesture/Expression key is configured in the property inspector: pick a
trigger from the list Gecko reports, optionally set a custom key title, and
arm/disarm that trigger's camera detection.

## Requirements

- MiraBox Stream Dock software 2.9+
- The Gecko desktop app running locally with its Stream Dock bridge enabled
  (serves the WebSocket API described in [PROTOCOL.md](PROTOCOL.md) on
  `127.0.0.1:34117`)

## Install (development)

Copy `com.geckostreamdeck.gecko.sdPlugin/` into the Stream Dock software's
plugin directory and restart the software:

- **Windows:** `%APPDATA%\HotSpot\StreamDock\plugins\`
- **macOS:** `~/Library/Application Support/HotSpot/StreamDock/plugins/`

## Package

```sh
./package-plugin.sh
```

Produces `dist/com.geckostreamdeck.gecko.streamDockPlugin` (a zip of the
`.sdPlugin` folder) suitable for sending to MiraBox for compatibility testing.

## Repo layout

```
streamdock-plugin/
├── com.geckostreamdeck.gecko.sdPlugin/
│   ├── manifest.json            # plugin + action declarations
│   ├── plugin/                  # runtime: Stream Dock ⇄ Gecko bridge
│   │   ├── app.html             # CodePath entry
│   │   ├── streamdock.js        # Stream Dock WebSocket wrapper
│   │   ├── gecko.js             # Gecko local-API client (reconnecting)
│   │   └── app.js               # action logic
│   ├── propertyinspector/       # per-key settings UI
│   └── images/                  # generated icons (see tools/)
├── tools/generate_icons.py      # regenerates images/ (no dependencies)
├── package-plugin.sh
└── PROTOCOL.md                  # Gecko-side API contract
```

## Status

Initial version for MiraBox compatibility testing. The Gecko desktop app must
implement the bridge API in [PROTOCOL.md](PROTOCOL.md); until it ships, keys
show "Not connected" in the property inspector and presses flash an alert.
