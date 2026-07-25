/**
 * Property inspector for the Gecko Stream Dock plugin.
 *
 * Registers with the Stream Dock software, then exchanges messages with the
 * plugin (sendToPlugin / sendToPropertyInspector) to list Gecko triggers and
 * save per-key settings.
 */
"use strict";

const ACTION_GESTURE = "com.geckostreamdeck.gecko.gesture";
const ACTION_EXPRESSION = "com.geckostreamdeck.gecko.expression";
const ACTION_TOGGLE = "com.geckostreamdeck.gecko.toggle";

let ws = null;
let piUUID = null;
let actionUUID = null;
let actionContext = null;
let settings = {};

const el = (id) => document.getElementById(id);

function connectElgatoStreamDeckSocket(inPort, inUUID, inRegisterEvent, inInfo, inActionInfo) {
  piUUID = inUUID;
  const actionInfo = JSON.parse(inActionInfo);
  actionUUID = actionInfo.action;
  actionContext = actionInfo.context;
  settings = (actionInfo.payload && actionInfo.payload.settings) || {};

  ws = new WebSocket("ws://127.0.0.1:" + inPort);
  ws.onopen = () => {
    ws.send(JSON.stringify({ event: inRegisterEvent, uuid: inUUID }));
    sendToPlugin({ command: "getTriggers" });
  };
  ws.onmessage = (msg) => {
    let data;
    try {
      data = JSON.parse(msg.data);
    } catch (e) {
      return;
    }
    if (data.event === "sendToPropertyInspector") {
      handlePluginMessage(data.payload || {});
    }
  };

  initUI();
}

function connectSocketJS(inPort, inUUID, inRegisterEvent, inInfo, inActionInfo) {
  connectElgatoStreamDeckSocket(inPort, inUUID, inRegisterEvent, inInfo, inActionInfo);
}

function sendToPlugin(payload) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({
      event: "sendToPlugin",
      action: actionUUID,
      context: piUUID,
      payload,
    }));
  }
}

function saveSettings() {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({
      event: "setSettings",
      context: piUUID,
      payload: settings,
    }));
  }
}

function initUI() {
  const isTriggerAction = actionUUID === ACTION_GESTURE || actionUUID === ACTION_EXPRESSION;

  if (isTriggerAction) {
    el("triggerRow").hidden = false;
    el("armRow").hidden = false;
    el("triggerLabel").textContent =
      actionUUID === ACTION_GESTURE ? "Gesture" : "Expression";
  }

  el("titleInput").value = settings.customTitle || "";
  el("armCheckbox").checked = settings.armed !== false;

  el("triggerSelect").addEventListener("change", () => {
    settings.triggerId = el("triggerSelect").value;
    saveSettings();
  });

  el("armCheckbox").addEventListener("change", () => {
    settings.armed = el("armCheckbox").checked;
    saveSettings();
    if (settings.triggerId) {
      sendToPlugin({
        command: "setTriggerEnabled",
        triggerId: settings.triggerId,
        enabled: settings.armed,
      });
    }
  });

  el("titleInput").addEventListener("input", () => {
    settings.customTitle = el("titleInput").value;
    saveSettings();
  });

  el("applyEndpoint").addEventListener("click", () => {
    sendToPlugin({
      command: "setGeckoEndpoint",
      host: el("hostInput").value.trim() || "127.0.0.1",
      port: Number(el("portInput").value) || 34117,
    });
  });
}

function handlePluginMessage(payload) {
  if (payload.command !== "state") {
    return;
  }

  const badge = el("connectionState");
  badge.textContent = payload.connected ? "Connected" : "Not connected";
  badge.className = "badge " + (payload.connected ? "badge-on" : "badge-off");

  el("hostInput").value = payload.geckoHost || "127.0.0.1";
  el("portInput").value = payload.geckoPort || 34117;

  const select = el("triggerSelect");
  const current = settings.triggerId || "";
  select.innerHTML = "";
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "— select —";
  select.appendChild(placeholder);
  (payload.triggers || []).forEach((t) => {
    const opt = document.createElement("option");
    opt.value = t.id;
    opt.textContent = t.name;
    select.appendChild(opt);
  });
  // Keep an unlisted saved trigger selectable (e.g. Gecko offline).
  if (current && ![...select.options].some((o) => o.value === current)) {
    const opt = document.createElement("option");
    opt.value = current;
    opt.textContent = current + " (unavailable)";
    select.appendChild(opt);
  }
  select.value = current;
}
