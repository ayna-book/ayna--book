
/* =========================================================
   AYNA BOOK — AUTONOMOUS RESILIENCE ENGINE
   Version: 1.0.0
   Purpose:
   - Circuit Breaker
   - Controlled Retry
   - Exponential Backoff + Jitter
   - Timeout and AbortSignal
   - Failure Isolation
   - Health and Metrics
========================================================= */

const VERSION = "1.0.0";

export function createAynaResilienceEngine(config = {}) {
  const settings = {
    failureThreshold: 5,
    resetTimeout: 15000,
    maxRetries: 2,
    baseDelay: 500,
    maxDelay: 8000,
    timeout: 15000,
    ...config
  };

  const circuits = new Map();
  const metrics = new Map();
  const events = new Map();

  let stopped = false;

  function emit(name, data) {
    for (const fn of events.get(name) || []) {
      try {
        fn(data);
      } catch (error) {
        console.error("[AYNA Resilience Event]", error);
      }
    }
  }

  function on(name, callback) {
    if (typeof callback !== "function") {
      throw new TypeError("Callback required");
    }

    if (!events.has(name)) events.set(name, new Set());
    events.get(name).add(callback);

    return () => events.get(name)?.delete(callback);
  }

  function getCircuit(name) {
    if (!circuits.has(name)) {
      circuits.set(name, {
        state: "CLOSED",
        failures: 0,
        successes: 0,
        openedAt: null,
        lastError: null
      });
    }

    return circuits.get(name);
  }

  function getMetrics(name) {
    if (!metrics.has(name)) {
      metrics.set(name, {
        attempts: 0,
        successes: 0,
        failures: 0,
        retries: 0,
        timeouts: 0,
        lastDuration: 0
      });
    }

    return metrics.get(name);
  }

  function openCircuit(name, circuit) {
    circuit.state = "OPEN";
    circuit.openedAt = Date.now();

    emit("circuit:open", {
      name,
      failures: circuit.failures
    });
  }

  function canRun(name) {
    const circuit = getCircuit(name);

    if (circuit.state === "CLOSED") return true;

    if (circuit.state === "OPEN") {
      const elapsed = Date.now() - circuit.openedAt;

      if (elapsed >= settings.resetTimeout) {
        circuit.state = "HALF_OPEN";

        emit("circuit:half-open", { name });

        return true;
      }

      return false;
    }

    // HALF_OPEN allows only one trial at a time.
    if (circuit.probeRunning) return false;

    circuit.probeRunning = true;
    return true;
  }

  function recordSuccess(name) {
    const circuit = getCircuit(name);

    circuit.failures = 0;
    circuit.successes++;
    circuit.lastError = null;
    circuit.probeRunning = false;

    if (circuit.state !== "CLOSED") {
      circuit.state = "CLOSED";
      circuit.openedAt = null;

      emit("circuit:closed", { name });
    }

    getMetrics(name).successes++;
  }

  function recordFailure(name, error) {
    const circuit = getCircuit(name);

    circuit.failures++;
    circuit.lastError = error?.message || String(error);
    circuit.probeRunning = false;

    getMetrics(name).failures++;

    if (
      circuit.state === "HALF_OPEN" ||
      circuit.failures >= settings.failureThreshold
    ) {
      openCircuit(name, circuit);
    }

    emit("operation:failed", {
      name,
      error: circuit.lastError,
      failures: circuit.failures
    });
  }

  function wait(ms, signal) {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(new Error("Operation aborted"));
        return;
      }

      const timer = setTimeout(() => {
        signal?.removeEventListener("abort", abort);
        resolve();
      }, ms);

      function abort() {
        clearTimeout(timer);
        reject(new Error("Operation aborted"));
      }

      signal?.addEventListener("abort", abort, {
        once: true
      });
    });
  }

  async function run(name, task, options = {}) {
    if (stopped) {
      throw new Error("Resilience Engine is stopped");
    }

    if (!name || typeof task !== "function") {
      throw new TypeError("Name and task function required");
    }

    if (!canRun(name)) {
      const error = new Error(
        `Circuit OPEN: ${name} temporarily unavailable`
      );

      emit("operation:blocked", { name });
      throw error;
    }

    const maxRetries = Math.max(
      0,
      Number(options.maxRetries ?? settings.maxRetries)
    );

    const timeout = Math.max(
      1,
      Number(options.timeout ?? settings.timeout)
    );

    const retryIf = options.retryIf || (() => true);
    const m = getMetrics(name);

    const startedAt = Date.now();
    let lastError;

    try {
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        m.attempts++;

        const controller = new AbortController();
        let timeoutId;

        try {
          const timeoutPromise = new Promise((_, reject) => {
            timeoutId = setTimeout(() => {
              controller.abort();

              m.timeouts++;

              reject(new Error(
                `Timeout after ${timeout}ms`
              ));
            }, timeout);
          });

          const operation = Promise.resolve().then(() =>
            task({
              signal: controller.signal,
              attempt: attempt + 1,
              service: name
            })
          );

          const result = await Promise.race([
            operation,
            timeoutPromise
          ]);

          clearTimeout(timeoutId);

          recordSuccess(name);

          m.lastDuration = Date.now() - startedAt;

          emit("operation:success", {
            name,
            attempt: attempt + 1,
            duration: m.lastDuration
          });

          return result;

        } catch (error) {
          clearTimeout(timeoutId);

          lastError = error;

          const shouldRetry =
            attempt < maxRetries &&
            retryIf(error) === true;

          if (!shouldRetry) break;

          m.retries++;

          const exponential = Math.min(
            settings.maxDelay,
            settings.baseDelay * (2 ** attempt)
          );

          const jitter = Math.random() * exponential * 0.25;
          const delay = Math.round(exponential + jitter);

          emit("operation:retry", {
            name,
            attempt: attempt + 1,
            delay,
            error: error.message
          });

          await wait(delay, options.signal);
        }
      }

      recordFailure(name, lastError);

      throw lastError || new Error("Operation failed");

    } finally {
      m.lastDuration = Date.now() - startedAt;
    }
  }

  function getStatus(name) {
    const circuit = getCircuit(name);
    const m = getMetrics(name);

    return {
      name,
      state: circuit.state,
      failures: circuit.failures,
      successes: circuit.successes,
      lastError: circuit.lastError,
      metrics: { ...m }
    };
  }

  function getAllStatus() {
    return [...new Set([
      ...circuits.keys(),
      ...metrics.keys()
    ])].map(getStatus);
  }

  function reset(name) {
    const circuit = getCircuit(name);

    circuit.state = "CLOSED";
    circuit.failures = 0;
    circuit.successes = 0;
    circuit.openedAt = null;
    circuit.lastError = null;
    circuit.probeRunning = false;

    emit("circuit:reset", { name });

    return getStatus(name);
  }

  function stop() {
    stopped = true;
    emit("engine:stopped");
  }

  function start() {
    stopped = false;
    emit("engine:started");
  }

  function destroy() {
    stop();
    circuits.clear();
    metrics.clear();
    events.clear();
  }

  return Object.freeze({
    version: VERSION,
    run,
    on,
    start,
    stop,
    destroy,
    reset,
    getStatus,
    getAllStatus
  });
}

export default createAynaResilienceEngine;
