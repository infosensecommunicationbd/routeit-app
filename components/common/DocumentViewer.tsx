import React, { useEffect, useState } from 'react';

/*
 * Lightweight in-app viewer for an uploaded document. Images render in a
 * zoomable lightbox; PDFs render in an <iframe> using the browser's native
 * embedded viewer (no extra library — keeps the bundle lean per
 * DEVELOPMENT_RULES). Anything else falls through to a plain "open in new
 * tab" link so the merchant can still grab it.
 */

interface DocumentViewerProps {
  url: string;
  fileName?: string | null;
  mimeType?: string | null;
  /** Hint when the mime type is missing — the URL alone is enough to pick
   *  a renderer for common file types. */
  fallbackKind?: 'image' | 'pdf' | 'other';
  onClose: () => void;
}

const inferKind = (url: string, mimeType?: string | null, fallback?: 'image' | 'pdf' | 'other'): 'image' | 'pdf' | 'other' => {
  if (mimeType) {
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType === 'application/pdf') return 'pdf';
  }
  const lower = url.toLowerCase();
  if (/\.(png|jpe?g|gif|webp|bmp|svg)(\?|$)/.test(lower)) return 'image';
  if (lower.includes('.pdf')) return 'pdf';
  return fallback ?? 'other';
};

export const DocumentViewer: React.FC<DocumentViewerProps> = ({ url, fileName, mimeType, fallbackKind, onClose }) => {
  const [zoom, setZoom] = useState(1);
  const kind = inferKind(url, mimeType, fallbackKind);

  // Esc closes the viewer — matches every other modal in the app.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 backdrop-blur-sm p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        // Near full-screen: a document is read, not glanced at — the old
        // 5xl / 70vh-image cap left ID cards and licences too small to check.
        className="bg-white rounded-2xl shadow-2xl w-full max-w-[min(96vw,1600px)] h-[94vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100">
          <div className="min-w-0">
            <h2 className="text-[13px] font-semibold text-gray-900 truncate">{fileName || 'Document'}</h2>
            {mimeType && <p className="text-[11px] text-gray-500 mt-0.5">{mimeType}</p>}
          </div>
          <div className="flex items-center gap-1.5">
            {kind === 'image' && (
              <>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.25, z - 0.25))}
                  className="p-1.5 rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 transition-colors"
                  aria-label="Zoom out"
                  title="Zoom out"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M11 8v6m-3-3h6m4 0a7 7 0 11-14 0 7 7 0 0114 0z" transform="translate(0,0)" /><path strokeLinecap="round" strokeLinejoin="round" d="M8 11h6" /></svg>
                </button>
                <span className="text-[11px] font-semibold text-gray-600 w-10 text-center">{Math.round(zoom * 100)}%</span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(4, z + 0.25))}
                  className="p-1.5 rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 transition-colors"
                  aria-label="Zoom in"
                  title="Zoom in"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M11 8v6m-3-3h6m4 0a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                </button>
                <div className="w-px h-5 bg-gray-200 mx-1" />
              </>
            )}
            <a
              href={url}
              download={fileName ?? undefined}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-[11px] font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5m0 0l5-5m-5 5V4" /></svg>
              Download
            </a>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
              aria-label="Close"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-gray-100">
          {kind === 'image' && (
            <div className="min-h-full w-full flex items-center justify-center p-3 sm:p-4">
              <img
                src={url}
                alt={fileName || 'Document'}
                style={{ transform: `scale(${zoom})`, transformOrigin: 'center center', transition: 'transform 0.15s ease' }}
                className="max-w-full max-h-[calc(94vh-6rem)] object-contain shadow-lg"
              />
            </div>
          )}
          {kind === 'pdf' && (
            <iframe
              title={fileName || 'PDF document'}
              src={url}
              className="block w-full h-full border-0 bg-white"
            />
          )}
          {kind === 'other' && (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-gray-400 shadow-sm">
                <svg className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
              </div>
              <p className="mt-3 text-[12px] font-medium text-gray-700">In-app preview not supported for this file type.</p>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2548AB] text-white text-[11px] font-semibold hover:bg-[#1e3d8f] transition-colors"
              >
                Open in new tab
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DocumentViewer;
