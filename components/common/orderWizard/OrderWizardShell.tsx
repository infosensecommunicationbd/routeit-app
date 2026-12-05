import React from 'react';
import ConfirmDialog from '../ConfirmDialog';

export interface OrderWizardShellProps {
  /** Applies the dashboard dark-mode scope to the fixed root. */
  dark: boolean;
  /** The wizard top bar (merchant passes its <WizardHeaderBar /> adapter). */
  header: React.ReactNode;
  /** Sticky error banners rendered under the header. */
  errors: { submitError?: string | null; stepError?: string | null };
  /** Width/centering class applied to the banner + body content wrappers. */
  contentWidthClass: string;
  mapFullscreen: boolean;
  mapPaneVisible: boolean;
  /** The right-hand map pane element; only rendered while `mapPaneVisible`. */
  mapPane?: React.ReactNode;
  /** Confirm-before-discard dialog state (guards the header back/close). */
  exitConfirm: {
    open: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    onCancel: () => void;
    /** Optional third choice — "Save draft & leave". Rendered as the middle
     *  button only when provided (e.g. merchant create / draft-edit). */
    saveDraft?: {
      label: React.ReactNode;
      onAction: () => void;
    };
  };
  /** The scrollable step body. */
  children: React.ReactNode;
  /** Optional action bar pinned below the scrollable body (e.g. the merchant
   *  wizard's Back / Continue footer). Omitted → no footer is rendered. */
  footer?: React.ReactNode;
}

// Shared outer shell for the order-creation wizard — the fixed-inset root, the
// form column (<aside> whose width flips when the side-map is open), the sticky
// error banners, the scrollable body slot, the right-hand map-pane slot, and
// the exit confirm dialog. Extracted 1:1 from the merchant advanced
// create-order wizard so a later phase can reshape the customer wizard onto the
// same shell. Merchant-specific portals (AddCustomerModal / ScheduleModal) stay
// with the caller and portal to document.body independently.
export const OrderWizardShell: React.FC<OrderWizardShellProps> = ({
  dark,
  header,
  errors,
  contentWidthClass,
  mapFullscreen,
  mapPaneVisible,
  mapPane,
  exitConfirm,
  children,
  footer,
}) => {
  const { submitError, stepError } = errors;
  return (
    <div className={`fixed inset-0 z-50 overflow-hidden ${dark ? 'dark-mode dashboard-shell bg-slate-950' : 'bg-[#f4f7fb]'}`}>
      <div className="flex h-full flex-col lg:flex-row">
        <aside
          className={`${
            mapFullscreen
              ? 'hidden'
              : mapPaneVisible
                ? 'h-[58vh] w-full lg:h-full lg:w-[560px] lg:flex-shrink-0 lg:border-r'
                : 'h-full w-full'
          } border-b border-gray-200 bg-white lg:border-b-0 dark:border-slate-700 dark:bg-slate-900`}
        >
          <div className="flex h-full flex-col">

            {/* ── Top bar (back · doc icon · title · centered stepper · actions) ── */}
            {header}

            {/* ── Sticky error banners (always visible, even when scrolled) ── */}
            {(submitError || stepError) && (
              <div className={`border-b border-gray-200 bg-white px-5 py-3 dark:border-slate-700 dark:bg-slate-900 ${contentWidthClass}`}>
                {submitError && (
                  <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-400/40 dark:bg-rose-500/15 dark:text-rose-300">
                    <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    {submitError}
                  </div>
                )}
                {stepError && (
                  <div className={`flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-400/40 dark:bg-rose-500/15 dark:text-rose-300 ${submitError ? 'mt-2' : ''}`}>
                    <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M4.062 19h15.876c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L2.33 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    {stepError}
                  </div>
                )}
              </div>
            )}

            {/* ── Body (scrollable) ── */}
            <div className="flex-1 overflow-y-auto">
              <div className={`px-5 py-5 ${contentWidthClass}`}>
                {children}
              </div>
            </div>

            {/* ── Footer action bar (pinned below the scroll area) ── */}
            {footer && (
              <div className="shrink-0 border-t border-gray-200 bg-white shadow-[0_-2px_10px_rgba(15,23,42,0.06)] dark:border-slate-700 dark:bg-slate-900">
                <div className={`px-5 py-3 ${contentWidthClass}`}>
                  {footer}
                </div>
              </div>
            )}

          </div>
        </aside>

        {/* Side-pane map slot — only mounts the heavy map instance when the
            caller has actually gated it visible. */}
        {mapPaneVisible && mapPane}
      </div>
      {/* Confirm-before-discard — guards the header back/close affordances so an
          accidental click doesn't wipe a partially-built order. */}
      <ConfirmDialog
        open={exitConfirm.open}
        title={exitConfirm.title}
        message={exitConfirm.message}
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        secondaryAction={exitConfirm.saveDraft}
        variant="danger"
        onConfirm={exitConfirm.onConfirm}
        onCancel={exitConfirm.onCancel}
      />
    </div>
  );
};

export default OrderWizardShell;
