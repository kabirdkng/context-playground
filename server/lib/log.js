function write(level, event, meta) {
  const entry = {
    level,
    event,
    timestamp: new Date().toISOString(),
    ...meta
  };
  console.log(JSON.stringify(entry));
}

function createLogger() {
  return {
    info(event, meta = {}) {
      write('info', event, meta);
    },
    warn(event, meta = {}) {
      write('warn', event, meta);
    },
    error(event, meta = {}) {
      write('error', event, meta);
    },
    child(baseMeta = {}) {
      return {
        info(event, meta = {}) {
          write('info', event, { ...baseMeta, ...meta });
        },
        warn(event, meta = {}) {
          write('warn', event, { ...baseMeta, ...meta });
        },
        error(event, meta = {}) {
          write('error', event, { ...baseMeta, ...meta });
        }
      };
    }
  };
}

module.exports = { createLogger };