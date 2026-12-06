import fs from 'node:fs';
import { createRequire } from 'node:module';

// On Node 26+, fd-slicer's FdSlicer ReadStream stalls under zlib backpressure
// inside yauzl.open -> extract-zip -> electron-packager, draining the event loop
// without completing extraction. Reading archives up to 512 MiB into a Buffer
// uses yauzl.fromBuffer (BufferSlicer), avoiding the FdSlicer stall.
const MAX_BUFFER_ZIP_BYTES = 512 * 1024 * 1024;
const PATCHED_SYMBOL = Symbol.for('hadron-build.yauzl-patched');

interface YauzlOpenOptions {
  autoClose?: boolean;
  [key: string]: unknown;
}

interface YauzlZipFile {
  isOpen?: boolean;
  on(event: string, listener: (...args: unknown[]) => void): void;
  once(event: string, listener: (...args: unknown[]) => void): void;
  emit(event: string, ...args: unknown[]): boolean;
}

type YauzlCallback = (err: Error | null, zipfile?: YauzlZipFile) => void;

interface YauzlModule {
  open: ((
    zipPath: string,
    optionsOrCb: YauzlOpenOptions | YauzlCallback,
    cb?: YauzlCallback
  ) => void) & { [PATCHED_SYMBOL]?: boolean };
  fromBuffer: (
    buffer: Buffer,
    options: YauzlOpenOptions,
    cb: YauzlCallback
  ) => void;
}

function resolveYauzl(): YauzlModule | null {
  try {
    const localRequire = createRequire(__filename);
    const packagerRequire = createRequire(
      localRequire.resolve('electron-packager')
    );
    const extractZipRequire = createRequire(
      packagerRequire.resolve('extract-zip')
    );
    return extractZipRequire('yauzl') as YauzlModule;
  } catch {
    return null;
  }
}

export function patchYauzlOpen(): void {
  const yauzl = resolveYauzl();
  if (!yauzl || yauzl.open[PATCHED_SYMBOL]) {
    return;
  }

  const originalOpen = yauzl.open.bind(yauzl);

  const patchedOpen = function (
    zipPath: string,
    optionsOrCb: YauzlOpenOptions | YauzlCallback,
    maybeCb?: YauzlCallback
  ): void {
    const options: YauzlOpenOptions =
      typeof optionsOrCb === 'function' ? {} : { ...optionsOrCb };
    const cb: YauzlCallback | undefined =
      typeof optionsOrCb === 'function' ? optionsOrCb : maybeCb;

    if (!cb) {
      originalOpen(zipPath, optionsOrCb, maybeCb);
      return;
    }

    fs.stat(zipPath, (statErr, stats) => {
      if (statErr || stats.size > MAX_BUFFER_ZIP_BYTES) {
        originalOpen(zipPath, options, cb);
        return;
      }

      const autoClose = options.autoClose !== false;
      fs.readFile(zipPath, (readErr, buf) => {
        if (readErr) {
          cb(readErr);
          return;
        }
        yauzl.fromBuffer(buf, options, (zipErr, zipfile) => {
          if (zipErr || !zipfile) {
            cb(zipErr);
            return;
          }
          // yauzl.fromBuffer forces autoClose=false, but callers like extract-zip wait for 'close'.
          if (autoClose) {
            let closed = false;
            zipfile.once('close', () => {
              closed = true;
            });
            zipfile.once('end', () => {
              if (!closed) {
                zipfile.emit('close');
              }
            });
          }
          cb(null, zipfile);
        });
      });
    });
  };

  (patchedOpen as YauzlModule['open'])[PATCHED_SYMBOL] = true;
  yauzl.open = patchedOpen;
}

patchYauzlOpen();
