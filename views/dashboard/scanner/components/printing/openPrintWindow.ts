/* ================================================================================
 * Shared print-window lifecycle for the scanner's printable surfaces (invoices,
 * shipping labels). Both printers open a blank window synchronously — tied to the
 * originating user gesture so the browser doesn't block it — drop in their own
 * self-contained HTML, wait for images to decode, then trigger the print dialog.
 * Keeping the lifecycle here means both surfaces wait for image decode identically
 * and share one "pop-ups blocked" error string.
 * ================================================================================ */

interface OpenPrintWindowOptions {
  /** Document <title> shown while the print dialog is open. */
  title: string;
  /** Inline stylesheet injected into the print window's <head>. */
  stylesheet: string;
  /** Window width in px. Defaults to 800. */
  width?: number;
  /** Window height in px. Defaults to 900. */
  height?: number;
}

/**
 * Open a print window, inject `bodyHtml` under `opts.stylesheet`, wait for every
 * image to decode, and fire the print dialog. The HTML is expected to be fully
 * self-contained (inline styles + data-URL assets) so it needs no external deps.
 *
 * Throws if the browser blocks the pop-up so the caller can surface a hint.
 */
export async function openPrintWindow(bodyHtml: string, opts: OpenPrintWindowOptions): Promise<void> {
  const { title, stylesheet, width = 800, height = 900 } = opts;

  // Open synchronously so the window stays tied to the originating user gesture —
  // browsers block window.open() that runs after an awaited async call.
  const printWindow = window.open('', '_blank', `width=${width},height=${height}`);
  if (!printWindow) {
    // Surface this to the caller so they can show a "popups blocked" hint.
    throw new Error('Print window was blocked. Allow pop-ups for this site and try again.');
  }

  printWindow.document.write(
    `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title><style>${stylesheet}</style></head><body><p style="font-family:Arial,sans-serif;padding:0.4in;color:#666;">Preparing…</p></body></html>`
  );
  printWindow.document.close();

  printWindow.document.body.innerHTML = bodyHtml;

  // Wait for images (merchant logo, QR codes, barcodes) to decode before printing.
  try {
    await Promise.all(Array.from(printWindow.document.images).map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise<void>((resolve) => {
        img.addEventListener('load', () => resolve(), { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
      });
    }));
  } catch {
    // Images may fail (CORS, 404) — still fall through to print.
  }
  // A short beat so freshly-set data URLs finish rasterizing without being jarring.
  await new Promise((resolve) => setTimeout(resolve, 250));

  printWindow.focus();
  printWindow.print();
  // Leave the window open briefly so the print dialog owns it; most browsers close
  // the tab once the dialog is dismissed. Closing immediately aborts printing.
  setTimeout(() => {
    try { printWindow.close(); } catch { /* swallowed — some browsers block programmatic close */ }
  }, 500);
}
