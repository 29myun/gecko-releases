/**
 * Gecko Stream Dock plugin — action logic.
 *
 * Bridges the Stream Dock software (streamdock.js) and the local Gecko app
 * (gecko.js):
 *   - keyDown on a Gesture/Expression key runs that trigger's Gecko function
 *   - keyDown on the Detection On/Off key pauses/resumes all detection
 *   - when Gecko detects a bound gesture/expression, the key flashes OK
 */
"use strict";

const ACTION_GESTURE = "com.geckostreamdeck.gecko.gesture";
const ACTION_EXPRESSION = "com.geckostreamdeck.gecko.expression";
const ACTION_TOGGLE = "com.geckostreamdeck.gecko.toggle";

const gecko = new GeckoClient();

// context -> { action, settings }
const keys = {};

/* ---------- Stream Dock lifecycle ---------- */

StreamDock.on("connected", () => {
  StreamDock.getGlobalSettings();
});

StreamDock.on("didReceiveGlobalSettings", (data) => {
  const s = (data.payload && data.payload.settings) || {};
  gecko.configure(s.geckoHost, s.geckoPort);
});

StreamDock.on("willAppear", (data) => {
  keys[data.context] = {
    action: data.action,
    settings: (data.payload && data.payload.settings) || {},
  };
  renderKey(data.context);
});

StreamDock.on("willDisappear", (data) => {
  delete keys[data.context];
});

StreamDock.on("didReceiveSettings", (data) => {
  const key = keys[data.context];
  if (key) {
    key.settings = (data.payload && data.payload.settings) || {};
    renderKey(data.context);
  }
});

StreamDock.on("keyDown", (data) => {
  const key = keys[data.context];
  if (!key) {
    return;
  }

  if (data.action === ACTION_TOGGLE) {
    const next = gecko.detectionEnabled === null ? true : !gecko.detectionEnabled;
    if (!gecko.setDetectionEnabled(next)) {
      StreamDock.showAlert(data.context);
    }
    return;
  }

  // Gesture / Expression keys: run the bound trigger's Gecko function now.
  const triggerId = key.settings.triggerId;
  if (!triggerId) {
    StreamDock.showAlert(data.context);
    return;
  }
  if (gecko.fireTrigger(triggerId)) {
    StreamDock.showOk(data.context);
  } else {
    StreamDock.showAlert(data.context);
  }
});

// Property inspector asks for data (trigger list, connection state).
StreamDock.on("sendToPlugin", (data) => {
  const payload = data.payload || {};
  if (payload.command === "getTriggers") {
    gecko.requestTriggers();
    pushStateToInspector(data.context, data.action);
  } else if (payload.command === "setGeckoEndpoint") {
    StreamDock.setGlobalSettings({
      geckoHost: payload.host,
      geckoPort: payload.port,
    });
    gecko.configure(payload.host, payload.port);
  } else if (payload.command === "setTriggerEnabled") {
    gecko.setTriggerEnabled(payload.triggerId, !!payload.enabled);
  }
});

StreamDock.on("propertyInspectorDidAppear", (data) => {
  gecko.requestTriggers();
  pushStateToInspector(data.context, data.action);
});

/* ---------- Gecko events ---------- */

gecko.on("connected", () => {
  broadcastConnectionState();
});

gecko.on("disconnected", () => {
  broadcastConnectionState();
  Object.keys(keys).forEach(renderKey);
});

gecko.on("triggers", () => {
  Object.entries(keys).forEach(([context, key]) => {
    pushStateToInspector(context, key.action);
    renderKey(context);
  });
});

gecko.on("status", () => {
  Object.entries(keys).forEach(([context, key]) => {
    if (key.action === ACTION_TOGGLE) {
      StreamDock.setState(context, gecko.detectionEnabled ? 0 : 1);
    }
  });
});

// Gecko detected a gesture/expression — flash the matching key(s).
gecko.on("trigger", (data) => {
  Object.entries(keys).forEach(([context, key]) => {
    if (
      (key.action === ACTION_GESTURE || key.action === ACTION_EXPRESSION) &&
      key.settings.triggerId === data.triggerId
    ) {
      StreamDock.showOk(context);
    }
  });
});

/* ---------- rendering helpers ---------- */

function renderKey(context) {
  const key = keys[context];
  if (!key) {
    return;
  }

  if (key.action === ACTION_TOGGLE) {
    if (gecko.detectionEnabled !== null) {
      StreamDock.setState(context, gecko.detectionEnabled ? 0 : 1);
    }
    return;
  }

  // Show the bound trigger's name as the key title (unless the user set one).
  if (!key.settings.customTitle) {
    const trigger = gecko.triggers.find((t) => t.id === key.settings.triggerId);
    StreamDock.setTitle(context, trigger ? trigger.name : "");
  }
}

function pushStateToInspector(context, action) {
  const kind =
    action === ACTION_GESTURE
      ? "gesture"
      : action === ACTION_EXPRESSION
        ? "expression"
        : null;
  StreamDock.sendToPropertyInspector(context, action, {
    command: "state",
    connected: gecko.connected,
    geckoHost: gecko.host,
    geckoPort: gecko.port,
    triggers: kind ? gecko.triggers.filter((t) => t.kind === kind) : [],
  });
}

function broadcastConnectionState() {
  Object.entries(keys).forEach(([context, key]) => {
    pushStateToInspector(context, key.action);
  });
}

// Connect to Gecko with defaults immediately; didReceiveGlobalSettings will
// reconfigure if the user picked a different host/port.
gecko.connect();
