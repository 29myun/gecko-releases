# Gecko ⇄ Stream Dock bridge protocol

The Stream Dock plugin talks to the Gecko desktop app over a **local
WebSocket** served by Gecko at `ws://127.0.0.1:34117` (host/port configurable
in the plugin's property inspector). All traffic stays on the local machine;
messages are JSON objects with a `type` field.

This documents the contract the Gecko app must implement for the plugin to
work. Version: `0.1.0`.

## Plugin → Gecko

| `type` | Fields | Meaning |
|---|---|---|
| `hello` | `client`, `version` | Sent once after connecting. |
| `subscribe` | `events: string[]` | Ask to receive `trigger`, `status`, and `triggers` push messages. |
| `listTriggers` | — | Request the current trigger list (answered with `triggers`). |
| `getStatus` | — | Request current status (answered with `status`). |
| `fire` | `triggerId` | Run the Gecko function bound to this trigger, as if it had been detected on camera. |
| `setTriggerEnabled` | `triggerId`, `enabled: bool` | Arm/disarm camera detection for one trigger. |
| `setDetectionEnabled` | `enabled: bool` | Pause/resume all camera detection. |

## Gecko → Plugin

| `type` | Fields | Meaning |
|---|---|---|
| `triggers` | `triggers: [{id, name, kind}]` | Full trigger list. `kind` is `"gesture"` or `"expression"`. Sent in reply to `listTriggers` and whenever the user edits triggers in Gecko. |
| `trigger` | `triggerId`, `name`, `kind` | Gecko detected this gesture/expression and ran its function. The plugin flashes any key bound to it. |
| `status` | `detectionEnabled: bool`, `cameraActive: bool` | Sent in reply to `getStatus` and on any state change (keeps the Detection On/Off key in sync). |
| `error` | `message`, `code?` | A request failed. |

## Notes for the Gecko app team

- Bind the listener to `127.0.0.1` only — never `0.0.0.0`.
- The plugin reconnects automatically with exponential backoff (1s → 15s),
  so Gecko can be restarted freely.
- Trigger `id`s should be stable across app restarts (keys persist them in
  Stream Dock settings).
