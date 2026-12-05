import React from 'react';
import { formatOrderStamp } from '../../utils/date';

/*
 * The delivery code, for the two readers allowed to see it.
 *
 * The customer holds the code and gives it to the driver at the door; the
 * store's staff can read it out to a customer who has lost it. The driver is
 * never shown it — that is what makes it proof of who received the order —
 * so this card must not be rendered on a driver or public-tracking surface.
 */

interface DeliveryCodeCardProps {
  /** The six digits while the order is on its way. Null once it is finished. */
  code?: string | null;
  /** When the driver entered the right code (ISO 8601). */
  confirmedAtIso?: string | null;
  audience: 'customer' | 'merchant';
}

const COPY: Record<DeliveryCodeCardProps['audience'], { title: string; hint: string }> = {
  customer: {
    title: 'Your delivery code',
    hint: 'Give this code to the driver when your order arrives. Keep it to yourself until then.',
  },
  merchant: {
    title: 'Delivery code',
    hint: 'The customer was sent this code and gives it to the driver at the door. Read it out to them if they have lost it.',
  },
};

const DeliveryCodeCard: React.FC<DeliveryCodeCardProps> = ({ code, confirmedAtIso, audience }) => {
  if (!code && !confirmedAtIso) return null;
  const copy = COPY[audience];

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
      <h3 className="text-[13px] font-semibold text-gray-900">{copy.title}</h3>
      {confirmedAtIso ? (
        <p className="mt-1 text-[12px] font-medium text-emerald-700">
          Confirmed by the driver · {formatOrderStamp(confirmedAtIso)}
        </p>
      ) : (
        <>
          <p
            data-no-sentence-case="true"
            className="mt-2 font-mono text-2xl font-bold tracking-[0.3em] text-gray-900"
            aria-label={`Delivery code ${(code ?? '').split('').join(' ')}`}
          >
            {code}
          </p>
          <p className="mt-2 text-[11px] text-gray-500">{copy.hint}</p>
        </>
      )}
    </div>
  );
};

export default DeliveryCodeCard;
