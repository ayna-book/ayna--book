
/* =========================================================
   AYNA BOOK — ZERO DATA AM RADIO ENGINE
   File: ayna-zero-mb-am-radio-engine.js
   Version: 1.0.0

   Features:
   - Offline AM radio information
   - AM frequency calculator
   - Wavelength calculator
   - Local station directory
   - External AM receiver bridge
   - No internet required for local functions

   IMPORTANT:
   JavaScript cannot directly activate phone AM hardware.
========================================================= */

const SPEED_OF_LIGHT = 299792458;

export function createAynaZeroMBAMRadio(options = {}) {
  const stations = Array.isArray(options.stations)
    ? [...options.stations]
    : [];

  const receiver = options.receiver || null;

  let active = false;
  let currentFrequency = 1000;
  const listeners = new Map();

  function emit(event, data = {}) {
    (listeners.get(event) || []).forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error("AM Radio Event:", error);
      }
    });
  }

  function on(event, callback) {
    if (typeof callback !== "function") {
      throw new TypeError("Callback required");
    }

    if (!listeners.has(event)) {
      listeners.set(event, new Set());
    }

    listeners.get(event).add(callback);

    return () => listeners.get(event)?.delete(callback);
  }

  function validateFrequency(kHz) {
    const value = Number(kHz);

    if (!Number.isFinite(value) || value < 530 || value > 1700) {
      throw new Error("AM frequency must be between 530 and 1700 kHz.");
    }

    return value;
  }

  function calculateWave(kHz) {
    const frequencyHz = validateFrequency(kHz) * 1000;
    const wavelength = SPEED_OF_LIGHT / frequencyHz;

    return {
      frequencyKHz: frequencyHz / 1000,
      wavelengthMeters: Number(wavelength.toFixed(2)),
      wavelengthKilometers: Number(
        (wavelength / 1000).toFixed(4)
      )
    };
  }

  async function tune(kHz) {
    currentFrequency = validateFrequency(kHz);

    if (!receiver || typeof receiver.tune !== "function") {
      throw new Error(
        "AM receiver hardware is not connected. " +
        "A supported external receiver is required."
      );
    }

    const result = await receiver.tune(currentFrequency);

    active = true;

    emit("tuned", {
      frequencyKHz: currentFrequency,
      result
    });

    return result;
  }

  async function stop() {
    if (receiver && typeof receiver.stop === "function") {
      await receiver.stop();
    }

    active = false;
    emit("stopped");
  }

  function addStation(station) {
    if (!station || !station.name) {
      throw new Error("Station name required.");
    }

    const frequency = validateFrequency(station.frequencyKHz);

    const record = {
      id: station.id || `am-${frequency}`,
      name: String(station.name),
      frequencyKHz: frequency,
      country: station.country || "",
      language: station.language || "",
      notes: station.notes || ""
    };

    const existing = stations.findIndex(
      item => item.id === record.id
    );

    if (existing >= 0) {
      stations[existing] = record;
    } else {
      stations.push(record);
    }

    emit("station-added", record);

    return record;
  }

  function getStations() {
    return stations.map(station => ({ ...station }));
  }

  function findStation(query) {
    const text = String(query || "").toLowerCase();

    return getStations().filter(station =>
      station.name.toLowerCase().includes(text) ||
      String(station.frequencyKHz).includes(text) ||
      station.country.toLowerCase().includes(text)
    );
  }

  function getStatus() {
    return {
      engine: "AYNA Zero MB AM Radio",
      version: "1.0.0",
      active,
      currentFrequencyKHz: currentFrequency,
      internetRequired: false,
      receiverConnected: !!receiver,
      hardwareControlAvailable:
        !!receiver && typeof receiver.tune === "function",
      stationCount: stations.length
    };
  }

  return Object.freeze({
    on,
    tune,
    stop,
    calculateWave,
    addStation,
    getStations,
    findStation,
    getStatus
  });
}

export default createAynaZeroMBAMRadio;
