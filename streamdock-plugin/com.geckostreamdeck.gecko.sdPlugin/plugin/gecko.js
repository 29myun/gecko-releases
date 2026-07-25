/**
 * Client for the Gecko desktop app's local bridge API.
 *
 * The plugin talks to Gecko over a local WebSocket (default
 * ws://127.0.0.1:34117). The message protocol is documented in
 * streamdock-plugin/PROTOCOL.md. All communication stays on localhost.
 */
"use strict";

const GECKO_DEFAULT_HOST = "127.0.0.1";
const GECKO_DEFAULT_PORT = 34117;
const RECONNECT_BASE_MS = 1000;
const RECONNECT_MAX_MS = 15000;

class GeckoClient {
  constructor() {
    this.ws = null;
    this.host = GECKO_DEFAULT_HOST;
    this.port = GECKO_DEFAULT_PORT;
    this.connected = false;
    this.reconnectDelay = RECONNECT_BASE_MS;
    this.reconnectTimer = null;
    this.listeners = {};
    // Last known state, kept so keys can render immediately on willAppear.
    this.detectionEnabled = null;
    this.triggers = [];
  }

  configure(host, port) {
    const newHost = host || GECKO_DEFAULT_HOST;
    const newPort = Number(port) || GECKO_DEFAULT_PORT;
    if (newHost === this.host && newPort === this.port && this.ws) {
      return;
    }
    this.host = newHost;
    this.port = newPort;
    this.reconnect();
  }

  connect() {
    if (this.ws) {
      this.ws.onclose = null;
      try {
        this.ws.close();
      } catch (e) {
        /* already closed */
      }
    }

    this.ws = new WebSocket("ws://" + this.host + ":" + this.port);

    this.ws.onopen = () => {
      this.connected = true;
      this.reconnectDelay = RECONNECT_BASE_MS;
      this.send({ type: "hello", client: "streamdock-plugin", version: "0.1.0" });
      this.send({ type: "subscribe", events: ["trigger", "status", "triggers"] });
      this.send({ type: "listTriggers" });
      this.send({ type: "getStatus" });
      this.emit("connected", {});
    };

    this.ws.onmessage = (msg) => {
      let data;
      try {
        data = JSON.parse(msg.data);
      } catch (e) {
        return;
      }
      this.handleMessage(data);
    };

    this.ws.onclose = () => {
      this.connected = false;
      this.emit("disconnected", {});
      this.scheduleReconnect();
    };

    this.ws.onerror = () => {
      /* onclose follows and handles the retry */
    };
  }

  reconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.reconnectDelay = RECONNECT_BASE_MS;
    this.connect();
  }

  scheduleReconnect() {
    if (this.reconnectTimer) {
      return;
    }
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, this.reconnectDelay);
    this.reconnectDelay = Math.min(this.reconnectDelay * 2, RECONNECT_MAX_MS);
  }

  handleMessage(data) {
    switch (data.type) {
      case "triggers":
        this.triggers = Array.isArray(data.triggers) ? data.triggers : [];
        this.emit("triggers", this.triggers);
        break;
      case "trigger":
        // Gecko detected a gesture/expression and ran its function.
        this.emit("trigger", data);
        break;
      case "status":
        this.detectionEnabled = !!data.detectionEnabled;
        this.emit("status", data);
        break;
      case "error":
        this.emit("error", data);
        break;
    }
  }

  send(payload) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  /** Run the Gecko function bound to a trigger, as if it had been detected. */
  fireTrigger(triggerId) {
    return this.send({ type: "fire", triggerId });
  }

  /** Arm or disarm camera detection for a single trigger. */
  setTriggerEnabled(triggerId, enabled) {
    return this.send({ type: "setTriggerEnabled", triggerId, enabled });
  }

  /** Pause or resume all of Gecko's camera detection. */
  setDetectionEnabled(enabled) {
    return this.send({ type: "setDetectionEnabled", enabled });
  }

  requestTriggers() {
    return this.send({ type: "listTriggers" });
  }

  on(event, handler) {
    (this.listeners[event] = this.listeners[event] || []).push(handler);
  }

  emit(event, data) {
    (this.listeners[event] || []).forEach((h) => h(data));
  }
}
