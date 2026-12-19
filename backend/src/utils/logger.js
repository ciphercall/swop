const fs = require('fs');
const path = require('path');
const { createLogger, format, transports } = require('winston');

require('winston-daily-rotate-file');

// Logs go to stdout/stderr (captured by the container's capped json-file
// driver) and, when the directory is writable, to a rotating file under logs/.
// The directory is created here so a missing logs/ can never crash the boot.
const logDir = path.resolve(process.cwd(), 'logs');

const printf = format.printf(
  (info) =>
    `${info.level}: ${[info.timestamp]}: ${info.message}`
);

const consoleFormat = format.combine(
  format.timestamp({ format: 'MMM-DD-YYYY HH:mm:ss' }),
  format.align(),
  printf
);

const fileFormat = format.combine(
  format.label({ label: 'SWOP' }),
  format.timestamp({ format: 'MMM-DD-YYYY HH:mm:ss' }),
  format.align(),
  format.printf(
    (info) =>
      `${info.label} ${info.level}: ${[info.timestamp]}: ${info.message}`
  )
);

const transportList = [new transports.Console({ format: consoleFormat })];

try {
  fs.mkdirSync(logDir, { recursive: true });
  transportList.push(
    new transports.DailyRotateFile({
      filename: path.join(logDir, 'log-error-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxFiles: '14d',
      format: fileFormat,
    })
  );
} catch (error) {
  // Read-only filesystem: keep the console transport only.
  console.warn(`[logger] file logging disabled: ${error.message || error}`);
}

module.exports = createLogger({
  transports: transportList,
});
