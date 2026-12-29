/**
 * Pure helper utilities for keyboard-emulating physical QR scanners
 * (USB HID, Wireless USB Receiver HID, and Bluetooth HID).
 *
 * Works with zero camera APIs, zero camera permissions, and zero external drivers.
 */

export const DEFAULT_HID_CONFIG = {
  /** Minimum characters required to treat a keystroke sequence as a QR scan */
  minLength: 6,
  /** Maximum characters allowed in a single scan buffer */
  maxLength: 512,
  /** Maximum gap (ms) between consecutive scanner keystrokes */
  maxKeyIntervalMs: 80,
  /** Idle timeout (ms) for scanners configured WITHOUT Enter/Tab suffix */
  idleFallbackMs: 180,
  /** Cooldown (ms) preventing duplicate processing of the same scanned value */
  duplicateCooldownMs: 1500,
  /** Terminator keys emitted by most HID scanners after payload */
  suffixKeys: ["Enter", "Tab"],
};

/**
 * Returns true if the event came from a modifier shortcut (Ctrl/Alt/Meta).
 */
export function isModifierShortcut(event) {
  return Boolean(event?.ctrlKey || event?.metaKey || event?.altKey);
}

/**
 * Stateful HID keystroke buffer with fast-burst detection,
 * Enter/Tab suffix termination, optional no-Enter idle fallback,
 * and duplicate scan suppression.
 */
export function createHidScanController(options = {}) {
  const config = { ...DEFAULT_HID_CONFIG, ...options };
  let buffer = "";
  let lastKeyTs = 0;
  let fastKeyCount = 0;
  let idleTimer = null;
  let lastAccepted = { value: "", ts: 0 };

  function clearIdleTimer() {
    if (idleTimer !== null) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
  }

  function resetBuffer() {
    clearIdleTimer();
    buffer = "";
    lastKeyTs = 0;
    fastKeyCount = 0;
  }

  function tryEmit(raw, source, now = Date.now()) {
    const trimmed = String(raw || "").trim();
    if (trimmed.length < config.minLength || trimmed.length > config.maxLength) {
      return { emitted: false, reason: "length" };
    }
    if (
      lastAccepted.value === trimmed &&
      now - lastAccepted.ts < config.duplicateCooldownMs
    ) {
      return { emitted: false, reason: "duplicate" };
    }
    lastAccepted = { value: trimmed, ts: now };
    return { emitted: true, value: trimmed, source };
  }

  /**
   * Process a single keydown event descriptor `{ key, ctrlKey, metaKey, altKey, now }`.
   * Returns `{ emitted, value?, source?, reason? }`.
   */
  function handleKey({
    key,
    ctrlKey = false,
    metaKey = false,
    altKey = false,
    now = Date.now(),
    onIdleEmit = null,
    fromDedicatedInput = false,
  }) {
    if (isModifierShortcut({ ctrlKey, metaKey, altKey })) {
      return { emitted: false, reason: "modifier" };
    }

    if (config.suffixKeys.includes(key)) {
      const candidate = buffer;
      const wasFast = fastKeyCount >= Math.max(2, Math.floor(config.minLength / 2));
      resetBuffer();
      if (!candidate) return { emitted: false, reason: "empty" };
      if (!fromDedicatedInput && !wasFast) {
        return { emitted: false, reason: "human_typing" };
      }
      return tryEmit(candidate, "suffix", now);
    }

    if (key === "Escape") {
      resetBuffer();
      return { emitted: false, reason: "cancelled" };
    }

    if (key === "Backspace") {
      buffer = buffer.slice(0, -1);
      lastKeyTs = now;
      return { emitted: false, reason: "backspace" };
    }

    // Ignore non-printable navigation/function keys
    if (typeof key !== "string" || key.length !== 1) {
      return { emitted: false, reason: "non_printable" };
    }

    const gap = lastKeyTs > 0 ? now - lastKeyTs : 0;
    if (lastKeyTs > 0 && gap > config.maxKeyIntervalMs && !fromDedicatedInput) {
      // Gap too slow for a scanner burst; reset buffer so ordinary human typing isn't merged
      buffer = "";
      fastKeyCount = 0;
    } else if (lastKeyTs > 0 && gap <= config.maxKeyIntervalMs) {
      fastKeyCount += 1;
    }

    if (buffer.length < config.maxLength) {
      buffer += key;
    }
    lastKeyTs = now;

    // Optional no-Enter suffix fallback when a fast burst pauses
    clearIdleTimer();
    if (
      typeof onIdleEmit === "function" &&
      config.idleFallbackMs > 0 &&
      buffer.length >= config.minLength &&
      fastKeyCount >= Math.max(2, Math.floor(config.minLength / 2))
    ) {
      const snapshot = buffer;
      idleTimer = setTimeout(() => {
        if (buffer === snapshot) {
          resetBuffer();
          const result = tryEmit(snapshot, "idle_fallback", Date.now());
          if (result.emitted) {
            onIdleEmit(result);
          }
        }
      }, config.idleFallbackMs);
    }

    return { emitted: false, reason: "buffered" };
  }

  /**
   * Process a complete pasted/input value (e.g., from input onChange or Enter submit).
   */
  function submitValue(raw, source = "input", now = Date.now()) {
    resetBuffer();
    return tryEmit(raw, source, now);
  }

  function destroy() {
    resetBuffer();
  }

  return {
    handleKey,
    submitValue,
    resetBuffer,
    destroy,
    getBuffer: () => buffer,
    getConfig: () => ({ ...config }),
  };
}
