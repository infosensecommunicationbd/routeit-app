import React from 'react';

/**
 * What anyone connecting a system to the webhooks needs to know, shown in the
 * panel itself so it is read at the moment of setting one up.
 *
 * Header names and the event name are a contract the store's own developer
 * types exactly, so they are marked to be shown as written.
 */
const Code: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <code data-no-sentence-case="true" className="rounded bg-white px-1 py-0.5 font-mono text-[10px] text-gray-700 ring-1 ring-gray-200">
    {children}
  </code>
);

const WebhookNotes: React.FC = () => (
  <div className="border-b border-gray-50 bg-gray-50/60 px-5 py-4" role="note" aria-label="Good to know about webhooks">
    <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Good to know</p>
    <ul className="mt-2 list-disc space-y-1.5 pl-4 text-[11px] leading-relaxed text-gray-600">
      <li>
        The address must start with <Code>https://</Code> and be reachable on the public internet. Order details
        include your customer's name, phone and address, so they are only sent over an encrypted connection.
      </li>
      <li>
        The signing secret is shown once, when you add an endpoint or rotate its secret. Copy it then: it cannot be
        shown again.
      </li>
      <li>
        Every request is signed. To check one, take the value of the <Code>X-Routeit-Timestamp</Code> header, a
        full stop, and the request body exactly as received; compute the HMAC-SHA256 of that with your signing
        secret; and compare it with the <Code>X-Routeit-Signature</Code> header, which is <Code>sha256=</Code>{' '}
        followed by that value. Refuse a request whose timestamp is more than a few minutes old.
      </li>
      <li>
        We announce orders (created, assigned, picked up, in transit, delivered, failed, cancelled and edited), refunds,
        new customers, and drivers going on and off duty. An endpoint with no events chosen receives every kind,
        including new kinds we add later.
      </li>
      <li>
        An order is announced once it is live. Drafts, including orders still waiting in an import, are not sent
        until they are published.
      </li>
      <li>
        Answer with a success status within 15 seconds; redirects are not followed. A delivery that fails is tried
        again a few times over about ten minutes; one your system refuses outright is not. After 20 failures in a
        row the endpoint is suspended until you pause and resume it.
      </li>
      <li>
        The same delivery can arrive more than once. Each one carries an <Code>id</Code> that stays the same across
        retries, so your system can ignore one it has already handled.
      </li>
    </ul>
  </div>
);

export default WebhookNotes;
