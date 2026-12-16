
/* =========================================================
   AYNA BOOK — RADIO WAVE ENGINE
   File: ayna-radio-wave-engine.js
   Version: 1.0.0

   Features:
   - AM/FM frequency information
   - Wavelength calculation
   - Frequency conversion
   - Radio band identification
   - Signal measurement input
   - Public station directory
   - Event notifications

   Does not control physical radio hardware.
========================================================= */

const SPEED_OF_LIGHT = 299792458;

const RADIO_BANDS = {
  AM: {
    min: 530,
    max: 1700,
    unit: "kHz"
  },
  FM: {
    min: 87.5,
    max: 108,
    unit: "MHz"
  }
};

export function createAynaRadioWaveEngine() {
  const listeners = new Map();

  function emit(event, data) {
    (listeners.get(event) || []).forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error("Radio event error:", error);
      }
    });
  }

  function on(event, callback) {
    if (typeof callback !== "function") {
      throw new TypeError("Callback must be a function");
    }

    if (!listeners.has(event)) {
      listeners.set(event, new Set());
    }

    listeners.get(event).add(callback);

    return () => listeners.get(event)?.delete(callback);
  }

  function toHz(frequency, unit) {
    const value = Number(frequency);

    if (!Number.isFinite(value) || value <= 0) {
      throw new Error("সঠিক ফ্রিকোয়েন্সি দিন।");
    }

    const multipliers = {
      Hz: 1,
      kHz: 1000,
      MHz: 1000000,
      GHz: 1000000000
    };

    if (!multipliers[unit]) {
      throw new Error("Unsupported frequency unit.");
    }

    return value * multipliers[unit];
  }

  function calculateWavelength(frequency, unit = "MHz") {
    const hz = toHz(frequency, unit);
    const wavelength = SPEED_OF_LIGHT / hz;

    const result = {
      frequency: Number(frequency),
      unit,
      frequencyHz: hz,
      wavelengthMeters: Number(wavelength.toFixed(4)),
      wavelengthCentimeters: Number(
        (wavelength * 100).toFixed(2)
      )
    };

    emit("wavelength-calculated", result);
    return result;
  }

  function identifyBand(frequency, unit = "MHz") {
    const hz = toHz(frequency, unit);
    const khz = hz / 1000;
    const mhz = hz / 1000000;

    let band = "OTHER";

    if (
      khz >= RADIO_BANDS.AM.min &&
      khz <= RADIO_BANDS.AM.max
    ) {
      band = "AM";
    } else if (
      mhz >= RADIO_BANDS.FM.min &&
      mhz <= RADIO_BANDS.FM.max
    ) {
      band = "FM";
    }

    return {
      frequencyHz: hz,
      band,
      description:
        band === "AM" ? "AM broadcast range" :
        band === "FM" ? "FM broadcast range" :
        "Other radio frequency range"
    };
  }

  function convertFrequency(value, fromUnit, toUnit) {
    const hz = toHz(value, fromUnit);

    const divisors = {
      Hz: 1,
      kHz: 1000,
      MHz: 1000000,
      GHz: 1000000000
    };

    if (!divisors[toUnit]) {
      throw new Error("Unsupported output unit.");
    }

    return {
      value: hz / divisors[toUnit],
      unit: toUnit
    };
  }

  // Accepts a measurement from compatible external hardware.
  // It does not measure radio signal strength itself.
  function analyzeSignal(rssi) {
    const value = Number(rssi);

    if (!Number.isFinite(value) || value > 0 || value < -150) {
      throw new Error("Invalid RSSI measurement.");
    }

    let quality = "দুর্বল";

    if (value >= -60) quality = "অত্যন্ত ভালো";
    else if (value >= -75) quality = "ভালো";
    else if (value >= -90) quality = "মাঝারি";
    else if (value >= -110) quality = "দুর্বল";

    const result = {
      rssiDbm: value,
      quality,
      source: "External hardware measurement"
    };

    emit("signal-analyzed", result);
    return result;
  }

  function getRadioBands() {
    return {
      AM: { ...RADIO_BANDS.AM },
      FM: { ...RADIO_BANDS.FM }
    };
  }

  function getDashboard() {
    return {
      engine: "AYNA Radio Wave Engine",
      version: "1.0.0",
      bands: getRadioBands(),
      capabilities: {
        frequencyCalculation: true,
        wavelengthCalculation: true,
        frequencyConversion: true,
        signalAnalysis: true,
        hardwareRadioControl: false,
        radioBroadcasting: false
      }
    };
  }

  return Object.freeze({
    on,
    calculateWavelength,
    identifyBand,
    convertFrequency,
    analyzeSignal,
    getRadioBands,
    getDashboard
  });
}

export default createAynaRadioWaveEngine;
