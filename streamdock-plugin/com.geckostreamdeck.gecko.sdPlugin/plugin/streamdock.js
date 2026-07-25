/**
 * Minimal wrapper around the Stream Dock (Elgato-compatible) plugin WebSocket
 * protocol. The Stream Dock software launches CodePath with a registration
 * port and expects the plugin to open a WebSocket and identify itself.
 */
"use strict";

const StreamDock = {
  ws: null,
  pluginUUID: null,
  events: {},

  connect(port, pluginUUID, registerEvent) {
    this.pluginUUID = pluginUUID;
    this.ws = new WebSocket("ws://127.0.0.1:" + port);

    this.ws.onopen = () => {
      this.ws.send(JSON.stringify({ event: registerEvent, uuid: pluginUUID }));
      this.emit("connected", {});
    };

    this.ws.onmessage = (msg) => {
      let data;
      try {
        data = JSON.parse(msg.data);
      } catch (e) {
        return;
      }
      if (data.event) {
        this.emit(data.event, data);
      }
    };

    this.ws.onclose = () => this.emit("disconnected", {});
  },

  on(event, handler) {
    (this.events[event] = this.events[event] || []).push(handler);
  },

  emit(event, data) {
    (this.events[event] || []).forEach((h) => h(data));
  },

  send(payload) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  },

  setTitle(context, title) {
    this.send({
      event: "setTitle",
      context,
      payload: { title, target: 0 },
    });
  },

  setImage(context, image) {
    this.send({
      event: "setImage",
      context,
      payload: { image, target: 0 },
    });
  },

  setState(context, state) {
    this.send({ event: "setState", context, payload: { state } });
  },

  showOk(context) {
    this.send({ event: "showOk", context });
  },

  showAlert(context) {
    this.send({ event: "showAlert", context });
  },

  setSettings(context, settings) {
    this.send({ event: "setSettings", context, payload: settings });
  },

  getSettings(context) {
    this.send({ event: "getSettings", context });
  },

  setGlobalSettings(settings) {
    this.send({
      event: "setGlobalSettings",
      context: this.pluginUUID,
      payload: settings,
    });
  },

  getGlobalSettings() {
    this.send({ event: "getGlobalSettings", context: this.pluginUUID });
  },

  sendToPropertyInspector(context, action, payload) {
    this.send({ event: "sendToPropertyInspector", context, action, payload });
  },

  logMessage(message) {
    this.send({ event: "logMessage", payload: { message } });
  },
};

/**
 * Registration entry points. Stream Dock's software calls the Elgato-named
 * function; some builds use connectSocketJS — both route to the same place.
 */
function connectElgatoStreamDeckSocket(inPort, inPluginUUID, inRegisterEvent, inInfo) {
  StreamDock.connect(inPort, inPluginUUID, inRegisterEvent);
}

function connectSocketJS(inPort, inPluginUUID, inRegisterEvent, inInfo) {
  connectElgatoStreamDeckSocket(inPort, inPluginUUID, inRegisterEvent, inInfo);
}
