
/* =========================================================
   AYNA BOOK — UNIVERSAL SATELLITE CONNECT
   File: satellite-connect.js
   Version: 1.0
   Purpose:
   - Internet connection monitoring
   - Satellite provider adapter system
   - Automatic network status updates
   - Future satellite API integration
   - Safe connection management

   IMPORTANT:
   This module does not independently connect a phone
   to a satellite. A compatible device, authorized
   satellite service and provider API are required.
========================================================= */

const AYNA_SATELLITE_CONFIG = {
  appName: "AYNA BOOK",
  version: "1.0.0",

  autoStart: true,

  // Do not assume that internet access is free.
  humanitarianMode: true,

  // Do not automatically purchase or activate a service.
  automaticPaidConnection: false,

  connectionCheckInterval: 15000
};

class AynaSatelliteConnect {

  constructor(config = {}) {

    this.config = {
      ...AYNA_SATELLITE_CONFIG,
      ...config
    };

    this.providers = new Map();
    this.listeners = new Set();

    this.activeProvider = null;
    this.started = false;
    this.intervalId = null;

    this.status = {
      app: "AYNA BOOK",
      online: false,
      internetStatus: "unknown",
      networkType: "unknown",
      effectiveType: "unknown",
      downlinkMbps: null,
      saveData: false,

      satelliteAvailable: false,
      satelliteConnected: false,
      satelliteProvider: null,

      humanitarianMode: this.config.humanitarianMode,
      automaticPaidConnection:
        this.config.automaticPaidConnection,

      lastUpdated: null,
      message: "Connection not checked yet."
    };

    this.handleOnline = () => this.refresh();
    this.handleOffline = () => this.refresh();
    this.handleNetworkChange = () => this.refresh();
  }

  /* -----------------------------------------
     START
  ----------------------------------------- */

  start() {

    if (this.started) {
      return this.getStatus();
    }

    this.started = true;

    if (typeof window !== "undefined") {

      window.addEventListener(
        "online",
        this.handleOnline
      );

      window.addEventListener(
        "offline",
        this.handleOffline
      );
    }

    const connection = this.getNetworkConnection();

    if (connection && connection.addEventListener) {

      connection.addEventListener(
        "change",
        this.handleNetworkChange
      );
    }

    this.refresh();

    this.intervalId = setInterval(
      () => this.refresh(),
      this.config.connectionCheckInterval
    );

    return this.getStatus();
  }

  /* -----------------------------------------
     NETWORK INFORMATION
  ----------------------------------------- */

  getNetworkConnection() {

    if (typeof navigator === "undefined") {
      return null;
    }

    return (
      navigator.connection ||
      navigator.mozConnection ||
      navigator.webkitConnection ||
      null
    );
  }

  refresh() {

    if (typeof navigator === "undefined") {
      return this.getStatus();
    }

    const connection = this.getNetworkConnection();

    const online = navigator.onLine === true;

    const networkType =
      connection?.type || "unknown";

    const effectiveType =
      connection?.effectiveType || "unknown";

    const downlink =
      Number.isFinite(connection?.downlink)
        ? connection.downlink
        : null;

    const saveData =
      connection?.saveData === true;

    this.status = {
      ...this.status,

      online,

      internetStatus: online
        ? "device-reports-online"
        : "offline",

      networkType,

      effectiveType,

      downlinkMbps: downlink,

      saveData,

      lastUpdated: new Date().toISOString(),

      message: online
        ? "Device reports an online network."
        : "No network connection reported."
    };

    this.emit();

    return this.getStatus();
  }

  /* -----------------------------------------
     PROVIDER REGISTRATION

     A provider adapter must be supplied by an
     authorized satellite service integration.
  ----------------------------------------- */

  registerProvider(provider) {

    if (!provider || typeof provider !== "object") {
      throw new Error("Invalid satellite provider.");
    }

    const { id, name, connect, getStatus, disconnect } =
      provider;

    if (!id || !name) {
      throw new Error("Provider ID and name are required.");
    }

    if (typeof connect !== "function") {
      throw new Error("Provider connect() is required.");
    }

    if (typeof getStatus !== "function") {
      throw new Error("Provider getStatus() is required.");
    }

    if (typeof disconnect !== "function") {
      throw new Error("Provider disconnect() is required.");
    }

    this.providers.set(id, {
      id,
      name,
      connect,
      getStatus,
      disconnect
    });

    this.status.satelliteAvailable = true;
    this.status.message =
      `${name} provider adapter registered.`;

    this.emit();

    return true;
  }

  /* -----------------------------------------
     LIST PROVIDERS
  ----------------------------------------- */

  getProviders() {

    return Array.from(this.providers.values()).map(
      provider => ({
        id: provider.id,
        name: provider.name
      })
    );
  }

  /* -----------------------------------------
     CONNECT TO AUTHORIZED PROVIDER

     The adapter handles the provider's actual
     authentication and connection procedure.
  ----------------------------------------- */

  async connect(providerId, options = {}) {

    const provider = this.providers.get(providerId);

    if (!provider) {
      throw new Error(
        `Provider not registered: ${providerId}`
      );
    }

    if (this.activeProvider) {
      throw new Error(
        "Disconnect the current provider first."
      );
    }

    this.status.message =
      `Connecting to ${provider.name}...`;

    this.emit();

    try {

      const result = await provider.connect({
        ...options,
        humanitarianMode: this.config.humanitarianMode
      });

      const connected =
        result?.connected === true;

      this.status.satelliteConnected = connected;

      this.status.satelliteProvider =
        connected ? provider.name : null;

      this.activeProvider =
        connected ? providerId : null;

      this.status.message = connected
        ? `${provider.name} reports connected.`
        : `${provider.name} did not confirm connection.`;

      this.emit();

      return {
        success: connected,
        provider: provider.name,
        result
      };

    } catch (error) {

      this.status.satelliteConnected = false;
      this.status.satelliteProvider = null;
      this.activeProvider = null;

      this.status.message =
        `Connection failed: ${error.message}`;

      this.emit();

      throw error;
    }
  }

  /* -----------------------------------------
     CHECK SATELLITE PROVIDER STATUS
  ----------------------------------------- */

  async checkSatelliteStatus() {

    if (!this.activeProvider) {
      return {
        connected: false,
        provider: null,
        message: "No satellite provider connected."
      };
    }

    const provider =
      this.providers.get(this.activeProvider);

    if (!provider) {
      return {
        connected: false,
        provider: null,
        message: "Provider unavailable."
      };
    }

    try {

      const result = await provider.getStatus();

      const connected =
        result?.connected === true;

      this.status.satelliteConnected = connected;

      if (!connected) {
        this.activeProvider = null;
        this.status.satelliteProvider = null;
      }

      this.status.message = connected
        ? `${provider.name} is connected.`
        : `${provider.name} is not connected.`;

      this.emit();

      return {
        ...result,
        connected,
        provider: provider.name
      };

    } catch (error) {

      this.status.message =
        `Status check failed: ${error.message}`;

      this.emit();

      throw error;
    }
  }

  /* -----------------------------------------
     DISCONNECT
  ----------------------------------------- */

  async disconnect() {

    if (!this.activeProvider) {
      return {
        success: true,
        message: "No satellite provider is active."
      };
    }

    const provider =
      this.providers.get(this.activeProvider);

    if (!provider) {
      throw new Error("Active provider not found.");
    }

    try {

      await provider.disconnect();

      this.activeProvider = null;

      this.status.satelliteConnected = false;
      this.status.satelliteProvider = null;

      this.status.message =
        `${provider.name} disconnected.`;

      this.emit();

      return {
        success: true,
        message: this.status.message
      };

    } catch (error) {

      this.status.message =
        `Disconnect failed: ${error.message}`;

      this.emit();

      throw error;
    }
  }

  /* -----------------------------------------
     LOW DATA MODE
  ----------------------------------------- */

  isLowDataMode() {

    return (
      this.status.saveData ||
      this.status.effectiveType === "slow-2g" ||
      this.status.effectiveType === "2g"
    );
  }

  /* -----------------------------------------
     READ STATUS
  ----------------------------------------- */

  getStatus() {

    return { ...this.status };
  }

  /* -----------------------------------------
     EVENT LISTENERS
  ----------------------------------------- */

  onChange(callback) {

    if (typeof callback !== "function") {
      throw new Error("Callback must be a function.");
    }

    this.listeners.add(callback);

    callback(this.getStatus());

    return () => {
      this.listeners.delete(callback);
    };
  }

  emit() {

    const currentStatus = this.getStatus();

    this.listeners.forEach(callback => {

      try {
        callback(currentStatus);
      } catch (error) {
        console.error(
          "AYNA Satellite listener error:",
          error
        );
      }

    });

  }

  /* -----------------------------------------
     STOP
  ----------------------------------------- */

  stop() {

    if (!this.started) return;

    this.started = false;

    if (typeof window !== "undefined") {

      window.removeEventListener(
        "online",
        this.handleOnline
      );

      window.removeEventListener(
        "offline",
        this.handleOffline
      );
    }

    const connection = this.getNetworkConnection();

    if (connection?.removeEventListener) {

      connection.removeEventListener(
        "change",
        this.handleNetworkChange
      );
    }

    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    this.status.message =
      "AYNA Satellite monitor stopped.";

    this.emit();
  }
}

/* =========================================
   CREATE GLOBAL INSTANCE
========================================= */

export const aynaSatellite =
  new AynaSatelliteConnect();

export const startAynaSatellite = () =>
  aynaSatellite.start();

export const getAynaSatelliteStatus = () =>
  aynaSatellite.getStatus();

export const registerAynaSatelliteProvider =
  provider =>
    aynaSatellite.registerProvider(provider);

export const connectAynaSatellite =
  (providerId, options) =>
    aynaSatellite.connect(providerId, options);

export const disconnectAynaSatellite = () =>
  aynaSatellite.disconnect();

export const checkAynaSatelliteStatus = () =>
  aynaSatellite.checkSatelliteStatus();

export const stopAynaSatellite = () =>
  aynaSatellite.stop();

/* =========================================
   AUTO START
========================================= */

if (
  AYNA_SATELLITE_CONFIG.autoStart &&
  typeof window !== "undefined"
) {
  startAynaSatellite();
}

console.info(
  "AYNA SATELLITE CONNECT ENGINE loaded."
);
