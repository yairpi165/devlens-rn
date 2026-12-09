/**
 * Custom Metro reporter that logs all events to a JSONL file.
 *
 * Usage:
 *   react-native start --customLogReporterPath ./path/to/reporter.cjs
 *
 * Or in metro.config.js:
 *   module.exports = { reporter: require('rn-devlens/metro-reporter') };
 */

const fs = require('fs');
const path = require('path');

const LOG_DIR = path.join(__dirname, '../../data');
const LOG_FILE = path.join(LOG_DIR, 'metro-events.jsonl');
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

// Throttle high-frequency events
const THROTTLED_TYPES = new Set(['bundle_transform_progressed']);
const THROTTLE_INTERVAL = 1000;
const lastThrottle = {};

let TerminalReporter;
try {
  TerminalReporter = require('metro/src/lib/TerminalReporter');
} catch {
  // Fallback if metro isn't available
  TerminalReporter = class {
    update() {}
  };
}

class DevToolsReporter extends TerminalReporter {
  constructor(...args) {
    super(...args);

    if (!fs.existsSync(LOG_DIR)) {
      fs.mkdirSync(LOG_DIR, { recursive: true });
    }

    // Write session start marker
    this._writeEvent({ type: 'session_start', timestamp: new Date().toISOString() });
  }

  update(event) {
    // Preserve normal Metro terminal output
    try {
      super.update(event);
    } catch {
      // Ignore terminal reporter errors
    }

    // Throttle high-frequency events
    if (THROTTLED_TYPES.has(event.type)) {
      const now = Date.now();
      if (lastThrottle[event.type] && now - lastThrottle[event.type] < THROTTLE_INTERVAL) {
        return;
      }
      lastThrottle[event.type] = now;
    }

    this._writeEvent({
      ...this._serializeEvent(event),
      timestamp: new Date().toISOString(),
    });
  }

  _serializeEvent(event) {
    const serialized = { ...event };

    // Serialize Error objects (not JSON-serializable)
    if (event.error instanceof Error) {
      serialized.error = {
        message: event.error.message,
        stack: event.error.stack,
        name: event.error.name,
      };
    }

    // Remove circular references from bundleDetails
    if (event.bundleDetails) {
      serialized.bundleDetails = {
        entryFile: event.bundleDetails.entryFile,
        platform: event.bundleDetails.platform,
        dev: event.bundleDetails.dev,
        minify: event.bundleDetails.minify,
      };
    }

    return serialized;
  }

  _writeEvent(event) {
    try {
      // Auto-rotate if file is too large
      if (fs.existsSync(LOG_FILE)) {
        const stat = fs.statSync(LOG_FILE);
        if (stat.size > MAX_FILE_SIZE) {
          fs.writeFileSync(LOG_FILE, '');
        }
      }

      fs.appendFileSync(LOG_FILE, JSON.stringify(event) + '\n');
    } catch {
      // Never crash Metro for logging failures
    }
  }
}

module.exports = DevToolsReporter;
