import React, { useEffect, useRef, useState } from 'react';
import {
  submitProofOfDelivery,
  updateDriverOrderStatus,
  type DriverOrder,
} from '../../../../services/driverApp';
import { useTranslator } from '../../../../services/i18n';
import { normalizeOrderNumber } from '../../../../services/orders';
import DeliveryCodeSection from './DeliveryCodeSection';

/*
 * Audit - Proof-of-delivery modal
 *   A driver finishes a delivery by:
 *     1. Capturing a photo via the device camera (getUserMedia).
 *     2. When the store asks for one, entering the delivery code the
 *        customer reads out (DeliveryCodeSection). The code is the
 *        customer's — it is never shown to the driver.
 *     3. Submitting. We tag the submission with the current geolocation and
 *        flip the order to `delivered`.
 *   Uses existing modal / button styling - no new tokens.
 */

interface Props {
  order: DriverOrder;
  onClose: () => void;
  onCompleted: (order: DriverOrder) => void;
}

const ProofOfDeliveryModal: React.FC<Props> = ({ order, onClose, onCompleted }) => {
  const { t } = useTranslator();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  // The store decides whether a delivery code is needed; the order remembers
  // one that was already accepted, so reopening this dialog does not ask twice.
  const codeRequired = order.pod_otp_required;
  const [codeConfirmed, setCodeConfirmed] = useState(Boolean(order.pod_otp_verified_at));
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Attempt to open the camera + capture geolocation as soon as the modal mounts.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => { /* may need user gesture */ });
        }
      } catch {
        setCameraError(t('driver.pod.cameraUnavailable'));
      }
    })();

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
        () => { /* silently omit - geotag is best-effort */ },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    }

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  const takePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return;
      setPhotoBlob(blob);
      if (photoPreview) URL.revokeObjectURL(photoPreview);
      setPhotoPreview(URL.createObjectURL(blob));
    }, 'image/jpeg', 0.85);
  };

  const handleUploadFallback = (file: File) => {
    setPhotoBlob(file);
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const canSubmit = photoBlob && (!codeRequired || codeConfirmed);

  const handleSubmit = async () => {
    if (!canSubmit || busy) return;
    setBusy(true);
    setSubmitError(null);
    try {
      await submitProofOfDelivery(order.id, photoBlob, coords?.latitude ?? null, coords?.longitude ?? null);
      const updated = await updateDriverOrderStatus(order.id, 'delivered');
      onCompleted(updated);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : t('driver.pod.saveFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100">
          <h2 className="text-[13px] font-bold text-gray-900">{t('driver.pod.title', { number: normalizeOrderNumber(order.order_number) })}</h2>
          <button type="button" onClick={onClose} aria-label={t('common.close')} className="text-gray-400 hover:text-gray-600">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Camera / preview */}
          <div className="rounded-lg border border-gray-200 overflow-hidden bg-gray-900 aspect-video relative">
            {photoPreview ? (
              <img src={photoPreview} alt={t('driver.pod.preview')} className="w-full h-full object-cover" />
            ) : (
              <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />
            )}
          </div>
          {cameraError && <p className="text-[11px] text-amber-700">{cameraError}</p>}
          <div className="flex items-center gap-2">
            {!photoPreview && !cameraError && (
              <button
                onClick={takePhoto}
                className="flex-1 py-2 bg-[#2548AB] text-white text-[12px] font-semibold rounded-lg hover:bg-[#1e3d8f]"
              >
                {t('driver.pod.capture')}
              </button>
            )}
            {photoPreview && (
              <button
                onClick={() => { if (photoPreview) URL.revokeObjectURL(photoPreview); setPhotoPreview(null); setPhotoBlob(null); }}
                className="py-2 px-3 border border-gray-200 text-gray-600 text-[12px] font-semibold rounded-lg hover:bg-gray-50"
              >
                {t('driver.pod.retake')}
              </button>
            )}
            <label className="py-2 px-3 border border-gray-200 text-gray-600 text-[12px] font-semibold rounded-lg hover:bg-gray-50 cursor-pointer">
              {t('driver.pod.upload')}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUploadFallback(f);
                e.target.value = '';
              }} />
            </label>
          </div>

          {/* Geo */}
          <div className="text-[11px] text-gray-500">
            {coords ? t('driver.pod.geotag', { lat: coords.latitude.toFixed(5), lng: coords.longitude.toFixed(5) }) : t('driver.pod.geotagUnavailable')}
          </div>

          {/* Delivery code — only for stores that ask for one. */}
          {codeRequired && (
            <DeliveryCodeSection
              orderId={order.id}
              confirmed={codeConfirmed}
              onConfirmed={() => setCodeConfirmed(true)}
              disabled={busy}
            />
          )}

          {submitError && (
            <p className="text-[11px] text-rose-600">{submitError}</p>
          )}

          <button
            onClick={() => { void handleSubmit(); }}
            disabled={!canSubmit || busy}
            className="w-full py-2.5 bg-emerald-600 text-white text-[13px] font-semibold rounded-lg hover:bg-emerald-700 disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed"
          >
            {busy ? t('driver.fail.submitting') : t('driver.pod.confirm')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProofOfDeliveryModal;
