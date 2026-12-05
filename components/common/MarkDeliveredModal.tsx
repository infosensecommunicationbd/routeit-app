import React, { useEffect, useRef, useState } from 'react';
import { submitOrderProofOfDelivery } from '../../services/orders';
import RequiredMark from './RequiredMark';

/*
 * Image confirmation for the dispatcher's "Mark delivered" — the merchant
 * counterpart of the driver app's proof-of-delivery capture. Shared by every
 * merchant surface that completes a delivery one order at a time (the
 * deliveries board and the order-detail rail), so the proof step reads the
 * same wherever a dispatcher happens to be standing. A photo is
 * OPTIONAL here (the dispatcher is usually at a desk, relaying a doorstep
 * photo the customer sent or a counter handoff), so the primary action
 * always works: with a photo it uploads to the order's pod_* fields first,
 * without one it just confirms. The status change itself stays with the
 * caller — including the undo grace window for terminal changes.
 */

interface MarkDeliveredModalProps {
  /** Display label, e.g. "#pust-0001". */
  orderLabel: string;
  /** Real backend order id — null for mock/local-only rows (no upload offered). */
  orderId: number | null;
  /** Fired after the (optional) photo upload succeeds; the caller then runs
   *  the normal delivered flow (optimistic row + undo window + PATCH). */
  onConfirmed: () => void;
  onClose: () => void;
  /** How the order finished. A store pickup lands in the same `delivered`
   *  status but nobody delivered anything — the customer collected it at the
   *  counter — so the wording follows the real event. The proof step itself is
   *  identical: a handoff is exactly as worth photographing as a doorstep. */
  completion?: 'delivery' | 'collection';
  /** The order carries a "Proof required" flag: the photo is mandatory and the
   *  confirm button stays disabled until one is attached. Only enforceable when
   *  there is a real order to upload to (`orderId` set). */
  proofRequired?: boolean;
}

const COMPLETION_COPY = {
  delivery: { title: 'Confirm delivery', proof: 'proof of delivery', confirm: 'Confirm delivered' },
  collection: { title: 'Confirm collection', proof: 'proof of collection', confirm: 'Confirm collected' },
} as const;

const MarkDeliveredModal: React.FC<MarkDeliveredModalProps> = ({ orderLabel, orderId, onConfirmed, onClose, completion = 'delivery', proofRequired = false }) => {
  const copy = COMPLETION_COPY[completion];
  const photoRequired = proofRequired && orderId != null;
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Revoke the object URL on unmount / replacement so previews don't leak.
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const handlePick = (file: File) => {
    setError(null);
    setPhoto(file);
    setPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  };

  const handleConfirm = async () => {
    if (busy) return;
    setError(null);
    if (photoRequired && !photo) {
      setError(`A photo is required as ${copy.proof} for this order.`);
      return;
    }
    if (photo && orderId != null) {
      setBusy(true);
      try {
        await submitOrderProofOfDelivery(orderId, photo);
      } catch (err) {
        setBusy(false);
        setError(err instanceof Error ? err.message : 'Could not upload the photo.');
        return;
      }
      setBusy(false);
    }
    onConfirmed();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={onClose}>
      <div
        className="w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl animate-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={copy.title}
      >
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3.5">
          <h2 className="text-[13px] font-bold text-gray-900">{copy.title} · {orderLabel}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-gray-400 transition-colors hover:text-gray-600">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="space-y-3 p-5">
          {orderId != null ? (
            <>
              <p className="text-[12px] text-gray-600">
                Add a photo as {copy.proof}{photoRequired ? <RequiredMark /> : ' (optional)'}. It appears on the order detail, the customer receipt, and the tracking page.
              </p>

              {preview ? (
                <div className="overflow-hidden rounded-lg border border-gray-200">
                  <img src={preview} alt="Proof of delivery preview" className="aspect-video w-full object-cover" />
                  <div className="flex items-center justify-between border-t border-gray-100 px-3 py-2">
                    <span className="truncate text-[11px] text-gray-500">{photo?.name}</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (preview) URL.revokeObjectURL(preview);
                        setPreview(null);
                        setPhoto(null);
                      }}
                      className="shrink-0 text-[11px] font-semibold text-rose-600 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full flex-col items-center gap-1.5 rounded-lg border border-dashed border-gray-300 bg-gray-50 px-4 py-6 transition-colors hover:border-[#2548AB]/50 hover:bg-[#2548AB]/5"
                >
                  <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  <span className="text-[12px] font-semibold text-gray-700">Add a photo</span>
                  <span className="text-[10px] text-gray-400">JPG or PNG. Max 10 MB</span>
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handlePick(f);
                  e.target.value = '';
                }}
              />
            </>
          ) : (
            <p className="text-[12px] text-gray-600">Mark this delivery as delivered?</p>
          )}

          {photoRequired && !photo && !error && (
            <p className="text-[11px] font-medium text-rose-600">This order requires a photo before it can be completed.</p>
          )}
          {error && <p className="text-[11px] font-medium text-rose-600">{error}</p>}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="rounded-lg px-4 py-2 text-[12px] font-semibold text-gray-600 transition-colors hover:bg-gray-100 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => { void handleConfirm(); }}
              disabled={busy || (photoRequired && !photo)}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
            >
              {busy ? 'Saving…' : photo ? 'Confirm with photo' : copy.confirm}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MarkDeliveredModal;
