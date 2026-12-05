import React from 'react';
import { cardClass } from '../constants';

interface StripeWebhookSetupProps {
  /** The endpoint URL to register in Stripe, as the server reports it. */
  webhookUrl: string;
}

/**
 * The URL to paste into Stripe, and which events the endpoint needs.
 *
 * Here rather than in a document because this is where somebody is standing
 * when they need it, and because the URL depends on the deployment — printing
 * the server's own answer removes the chance of registering an endpoint
 * against the wrong host.
 *
 * The signing secret is per endpoint, so creating a second endpoint means a
 * second secret. That is the detail people get wrong, and it is the reason the
 * list below is one endpoint rather than one per concern.
 */
const StripeWebhookSetup: React.FC<StripeWebhookSetupProps> = ({ webhookUrl }) => {
  const [copied, setCopied] = React.useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access is denied in some browsers and over plain HTTP. The
      // URL is on screen and selectable, so this is a convenience, not a step.
      setCopied(false);
    }
  };

  return (
    <section className={cardClass}>
      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Webhook endpoint</h3>
      <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-slate-600 dark:text-slate-400">
        Stripe calls this URL when a payment succeeds, a card is declined, or a merchant cancels. Create the
        endpoint in Stripe, then paste its signing secret into the matching mode below. Sandbox and live each need
        their own endpoint, and each one has its own secret.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <code className="flex-1 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono text-[12px] text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
          {webhookUrl}
        </code>
        <button
          type="button"
          onClick={copy}
          className="rounded-lg border border-slate-200 px-3.5 py-2 text-[12px] font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      <p className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        Events to send
      </p>
      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
        Select the <span className="font-semibold">checkout session</span>,{' '}
        <span className="font-semibold">customer subscription</span>,{' '}
        <span className="font-semibold">invoice</span>, <span className="font-semibold">credit note</span>,{' '}
        <span className="font-semibold">charge dispute</span> and{' '}
        <span className="font-semibold">payment intent succeeded</span> events. Sending everything also works —
        anything unrecognised is acknowledged and ignored rather than retried.
      </p>
    </section>
  );
};

export default StripeWebhookSetup;
