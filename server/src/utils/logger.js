const formatTime = () => new Date().toISOString();

export const logger = {
  info: (message, ...args) => {
    console.log(`[${formatTime()}] [INFO] ${message}`, ...args);
  },
  warn: (message, ...args) => {
    console.warn(`[${formatTime()}] [WARN] ${message}`, ...args);
  },
  error: (message, ...args) => {
    console.error(`[${formatTime()}] [ERROR] ${message}`, ...args);
  },
};

