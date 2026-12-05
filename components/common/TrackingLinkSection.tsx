import React, { useState } from 'react';

/**
 * Public tracking-link panel — copy the link, optionally mail it to the
 * customer (merchant) or hand it to the native share sheet (customer).
 *
 * Promoted verbatim out of `TrackingLinkSection` in
 * `views/dashboard/orders/components/DeliveryInfo.tsx` so the merchant right
 * rail and the customer order detail paint one implementation. Every class
 * string is byte-identical to that merchant source.
 *
 * Props are primitives on purpose — no `DummyOrder`, no customer payload type.
 * Every optional prop defaults to today's merchant output, so the merchant
 * adapter opts *in* to the mailto affordance and the customer simply omits it.
 *
 * The panel never silently vanishes: with no tracking token yet, the heading
 * and the italic "available once dispatched" line still render and the actions
 * sit disabled, so neither surface shows a hole where a link should be.
 */
interface TrackingLinkSectionProps {
  /** The public tracking URL. Empty string → actions disabled + italic hint. */
  url: string;
  /**
   * Merchant-only: renders the "Send to customer" mailto button. Off by
   * default — the customer surface has no business mailing itself a link.
   */
  showSendToCustomer?: boolean;
  /** Recipient address for the mailto. Blank → the button renders disabled. */
  customerEmail?: string;
  /** Greeting name for the mailto body. */
  customerName?: string;
  /** Order reference woven into the mailto subject. */
  orderNumber?: string;
  /** Tighter button padding for narrow rails. */
  compact?: boolean;
  /** Heading override. Defaults to the merchant's "Customer tracking link". */
  heading?: string;
  /** Optional line under the heading. Merchant passes none. */
  subtitle?: React.ReactNode;
  /**
   * Customer-only: show the URL itself in a read-only monospace field beside
   * the actions, so the recipient can see what they're about to share.
   */
  showUrlPreview?: boolean;
  /**
   * Customer-only: a native share-sheet button (falls back to clipboard when
   * the Web Share API is unavailable or the sheet is dismissed).
   */
  showShareButton?: boolean;
}

export const TrackingLinkSection: React.FC<TrackingLinkSectionProps> = ({
  url,
  showSendToCustomer = false,
  customerEmail,
  customerName,
  orderNumber,
  compact = false,
  heading = 'Customer tracking link',
  subtitle,
  showUrlPreview = false,
  showShareButton = false,
}) => {
  const [copied, setCopied] = useState(false);
  // When the order doesn't have a tracking_token yet (rare — pre-confirm
  // CSV draft), `url` is empty. Disable the Copy / Send affordances so
  // the merchant doesn't hand the customer a broken link.
  const hasUrl = typeof url === 'string' && url.length > 0;
  const hasEmail = typeof customerEmail === 'string' && customerEmail.length > 0;
  const actionButtonClass = compact
    ? 'px-2.5 py-1.5 text-[10px]'
    : 'px-3 py-2 text-[11px]';
  const copyLink = () => {
    if (!hasUrl) return;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {
      /* clipboard API can be denied in non-secure contexts — silent no-op */
    });
  };
  const sendToCustomer = () => {
    if (!hasUrl || !hasEmail) return;
    const greeting = customerName ? `Hi ${customerName},` : 'Hi,';
    const orderRef = orderNumber ? ` for order ${orderNumber}` : '';
    const subject = encodeURIComponent(`Your delivery tracking link${orderRef}`);
    const body = encodeURIComponent(
      `${greeting}\n\nYou can track your delivery here:\n${url}\n\nThanks for choosing us.`,
    );
    window.location.href = `mailto:${encodeURIComponent(customerEmail as string)}?subject=${subject}&body=${body}`;
  };
  const shareLink = async () => {
    if (!hasUrl) return;
    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        await (navigator as Navigator & { share: (data: ShareData) => Promise<void> }).share({
          title: 'Track my order',
          url,
        });
        return;
      } catch {
        /* user cancelled the share sheet — fall through to clipboard */
      }
    }
    copyLink();
  };
  const sendDisabled = !hasUrl || !hasEmail;
  return (
    <div>
      <h4 className="text-[13px] font-semibold text-gray-900 mb-2">{heading}</h4>
      {subtitle && <p className="text-[11px] text-gray-500 mb-2">{subtitle}</p>}
      {!hasUrl && (
        <p className="text-[11px] text-gray-400 italic mb-2">Tracking link will be available once the order is dispatched.</p>
      )}
      <div className="flex items-center gap-2 flex-wrap">
        {showUrlPreview && hasUrl && (
          <div className="flex-1 overflow-hidden rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-2 font-mono text-[11px] text-gray-600">
            <p className="truncate" title={url}>{url}</p>
          </div>
        )}
        <button onClick={copyLink} disabled={!hasUrl} className={`${actionButtonClass} font-medium rounded-lg border transition-all ${!hasUrl ? 'bg-gray-50 border-gray-200 text-gray-300 cursor-not-allowed' : copied ? 'bg-emerald-50 border-emerald-300 text-emerald-700' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
          {copied ? (
            <span className="flex items-center gap-1">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
              Copied
            </span>
          ) : (
            <span className="flex items-center gap-1">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 00-2 2z" /></svg>
              Copy link
            </span>
          )}
        </button>
        {showSendToCustomer && (
          <button
            onClick={sendToCustomer}
            disabled={sendDisabled}
            title={sendDisabled && !hasEmail ? 'No customer email on file' : undefined}
            className={`${actionButtonClass} font-medium rounded-lg border transition-all ${sendDisabled ? 'bg-gray-50 border-gray-200 text-gray-300 cursor-not-allowed' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`}
          >
            <span className="flex items-center gap-1">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
              Send to customer
            </span>
          </button>
        )}
        {showShareButton && (
          <button
            type="button"
            onClick={() => { void shareLink(); }}
            disabled={!hasUrl}
            className={`${actionButtonClass} font-medium rounded-lg border transition-all ${!hasUrl ? 'bg-gray-50 border-gray-200 text-gray-300 cursor-not-allowed' : 'bg-[#2548AB] border-[#2548AB]/20 text-white hover:bg-[#1e3d8f]'}`}
          >
            <span className="flex items-center gap-1">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" /></svg>
              Share
            </span>
          </button>
        )}
      </div>

      {/* The hand-drawn "map preview" that used to live here (fabricated
          ETA/km, gradient placeholder tiles) was removed — live tracking is
          the shared DeliveryMap on this same screen, and fake numbers are
          never shown. */}
    </div>
  );
};

export default TrackingLinkSection;
