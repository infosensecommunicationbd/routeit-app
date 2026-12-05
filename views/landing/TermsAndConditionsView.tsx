import React from 'react';
import { Link } from 'react-router-dom';
import Markdown from '../../components/common/Markdown';
import SEO from '../../components/common/SEO';
import { usePublishedLegalDocument } from '../../components/landing/useMarketingContent';
import { SUPPORT_EMAIL } from '../../data/supportContact';
import {
  Keep,
  LegalItem,
  LegalList,
  LegalPage,
  LegalSection,
  LegalSubheading,
} from './legal/LegalDocument';
import { LEGAL_ADDRESS, LEGAL_COMPANY_NAME, LEGAL_PHONE_DISPLAY, LEGAL_PHONE_HREF } from './legal/legalCompany';

interface TermsAndConditionsViewProps {
  onBack: () => void;
}

const SEO_DESCRIPTION =
  'The terms of service for using Routeit, operated by Routeit: accounts, the roles of stores, drivers and customers, subscriptions, payments and liability.';

const inlineLink = 'text-[#2548AB] font-bold hover:underline';

const TermsAndConditionsView: React.FC<TermsAndConditionsViewProps> = ({ onBack }) => {
  // A published version replaces this page's built-in copy. Until an admin
  // publishes one, `document` is null and everything below renders.
  const { document: publishedDocument } = usePublishedLegalDocument('terms');

  if (publishedDocument) {
    return (
      <div className="pt-24 pb-16 min-h-screen bg-white">
        <SEO title="Terms of service | Routeit" description={SEO_DESCRIPTION} keywords="routeit terms of service" />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 mb-6 text-[11px] font-bold text-[#2548AB] uppercase tracking-[0.15em] bg-blue-50 rounded-[15px] border border-blue-100/50">
              Version {publishedDocument.version}
              {publishedDocument.effective_at &&
                ` · effective ${new Date(publishedDocument.effective_at).toLocaleDateString()}`}
            </div>
            <h1 className="text-3xl lg:text-5xl font-bold text-slate-900 tracking-tighter font-['Space_Grotesk'] leading-tight mb-6">
              {publishedDocument.title}
            </h1>
          </div>
          <Markdown content={publishedDocument.body} />
        </div>
      </div>
    );
  }

  return (
    <>
      <SEO title="Terms of service | Routeit" description={SEO_DESCRIPTION} keywords="routeit terms of service" />
      <LegalPage
        titleStart="Terms of"
        titleEnd="service."
        intro={
          <p>
            Please read these terms before you use Routeit. By creating an account or using our services, you agree to them. If you do
            not agree, do not use the services.
          </p>
        }
      >
        <LegalSection number={1} title="Who these terms are with">
          <p>
            These terms are an agreement between you and <Keep>{LEGAL_COMPANY_NAME}</Keep>, <Keep>{LEGAL_ADDRESS}</Keep>, which
            operates Routeit ("Routeit", "we", "us" or "our"). They cover our websites, the merchant dashboard, the driver and customer
            portals, the public order-tracking page, and the Routeit Go and Routeit Driver apps (together, the "services"). Our{' '}
            <Link to="/privacy" className={inlineLink}>
              privacy policy
            </Link>{' '}
            explains how we handle personal information.
          </p>
        </LegalSection>

        <LegalSection number={2} title="What Routeit is, and who is responsible for what" shaded>
          <p>
            Routeit is software. Independent businesses ("stores") use it to take orders, dispatch drivers and follow deliveries. Their
            customers use it to order and track, and drivers use it to accept and complete deliveries.
          </p>
          <LegalList>
            <LegalItem subject="The store">
              is the seller. It is responsible for its goods and services, its prices, taxes and fees, its delivery times, its
              refund and cancellation rules, and its drivers, including how they are engaged and paid. Your order is a transaction
              between you and the store.
            </LegalItem>
            <LegalItem subject="Routeit">
              provides the software that the store, its drivers and its customers use. We do not sell, prepare, own or inspect the
              goods being delivered, we do not employ the store's drivers, and we are not a party to the sale between a store and its
              customers.
            </LegalItem>
          </LegalList>
          <p>
            If you have a problem with an order, a delivery or a driver, contact the store first. We may help where we can, but the
            store is responsible for resolving it.
          </p>
        </LegalSection>

        <LegalSection number={3} title="Accounts and eligibility">
          <LegalList>
            <LegalItem>You must be at least 18 years old and able to enter into a binding agreement.</LegalItem>
            <LegalItem>You must give accurate and current information, and keep it up to date.</LegalItem>
            <LegalItem>
              You are responsible for keeping your sign-in details private and for everything done through your account. Tell us
              promptly if you think your account has been used without your permission.
            </LegalItem>
            <LegalItem>
              If you use the services for a business, you confirm that you are allowed to bind that business to these terms.
            </LegalItem>
            <LegalItem>You may delete your account at any time, as described in our privacy policy.</LegalItem>
          </LegalList>
        </LegalSection>

        <LegalSection number={4} title="Merchant subscriptions, trials and billing" shaded>
          <p>These terms apply to stores that subscribe to Routeit.</p>
          <LegalList>
            <LegalItem label="Plans">
              Routeit is offered on plans with different features and limits. The current plans, prices and billing intervals are
              shown on our{' '}
              <Link to="/pricing" className={inlineLink}>
                pricing page
              </Link>{' '}
              and in the dashboard. Plans and prices may change, and a change applies to your next billing period.
            </LegalItem>
            <LegalItem label="Free trials">
              Some plans start with a free trial. We tell you how long it lasts before it starts. When a trial ends, the plan
              becomes a paid plan if you have set up payment.
            </LegalItem>
            <LegalItem label="Payment">
              Subscription payments are taken through Stripe, and you authorise us to charge the payment method you provide for each
              billing period until you cancel. You can change plan or cancel in the dashboard. Fees are shown in the currency of the
              plan, and you are responsible for any taxes that apply.
            </LegalItem>
            <LegalItem label="Invoices">
              We issue an invoice when a paid plan starts or renews. Invoices state their payment terms.
            </LegalItem>
            <LegalItem label="Cancellation">
              If you cancel, you keep access until the end of the period you have already paid for.
            </LegalItem>
            <LegalItem label="Failed or lapsed payments">
              If a payment fails, we will tell you and try to collect it, and your plan may show as past due while we do. If a paid
              period ends without payment, there is a short grace period of a few days. After that, access to the dashboard is
              restricted until the subscription is paid. A restricted store can still sign in, manage billing and export its data,
              and drivers already on a route can finish it.
            </LegalItem>
            <LegalItem label="Refunds">
              Subscription fees are not refundable, except where the law requires it or where we agree otherwise in writing. If
              you think you were charged in error, contact us and we will look into it.
            </LegalItem>
          </LegalList>
        </LegalSection>

        <LegalSection number={5} title="Customer orders and payments">
          <p>
            When you order from a store, you agree to pay the store the price, delivery fees, taxes and any tip shown at checkout.
            What payment methods you can use depends on the store. They can include:
          </p>
          <LegalList>
            <LegalItem label="Cash on delivery">you pay the driver when the order arrives.</LegalItem>
            <LegalItem label="Wallet">you pay from a balance held with the store, which you can top up.</LegalItem>
            <LegalItem label="Card">
              card payments are processed by Stripe. Depending on how the store is set up, the payment may be taken by the store
              through its own Stripe account. We do not store full card numbers.
            </LegalItem>
          </LegalList>
          <p>
            Refunds, cancellations and changes to an order are governed by the store's own policies and decisions, and by the law that
            applies to you. A refund goes back to the payment method or wallet that was used, where the store approves it. Tips go to
            the driver.
          </p>
        </LegalSection>

        <LegalSection number={6} title="Deliveries">
          <p>
            Deliveries are carried out by the store's drivers. Delivery and arrival times shown in the services are estimates, and we
            do not guarantee them or the continuous availability of any delivery. Risk of loss or damage to goods is between you and
            the store and its driver, as set out in the store's terms and the law that applies.
          </p>
        </LegalSection>

        <LegalSection number={7} title="Drivers">
          <p>If you use the services as a driver, you agree that you will:</p>
          <LegalList>
            <LegalItem>give accurate information and documents, and keep them current;</LegalItem>
            <LegalItem>hold the licences, insurance and permissions the law and the store require for the deliveries you make;</LegalItem>
            <LegalItem>follow traffic and safety laws, and not use the app in a way that is unsafe while driving;</LegalItem>
            <LegalItem>handle goods and customers' information with care, and use customer information only to make the delivery;</LegalItem>
            <LegalItem>
              allow the app to share your location with the store and the customer while you are on duty, as described in our
              privacy policy;
            </LegalItem>
            <LegalItem>
              not share your account, and not take payment or goods for a delivery other than as the order requires.
            </LegalItem>
          </LegalList>
          <p>
            Your relationship with the store, including pay, payouts and whether you are an employee or an independent contractor, is
            between you and the store. It is not with Routeit.
          </p>
        </LegalSection>

        <LegalSection number={8} title="Acceptable use" shaded>
          <p>You agree not to:</p>
          <LegalList>
            <LegalItem>use the services for anything unlawful, or to deliver goods that are illegal or prohibited;</LegalItem>
            <LegalItem>harass, threaten or discriminate against any person;</LegalItem>
            <LegalItem>give false information, or take part in fraud, including false orders, ratings or documents;</LegalItem>
            <LegalItem>interfere with or disrupt the services, or try to get into accounts or systems you are not allowed to use;</LegalItem>
            <LegalItem>copy, scrape, reverse engineer or resell the services except as we allow;</LegalItem>
            <LegalItem>upload harmful code or content that you do not have the right to share.</LegalItem>
          </LegalList>
        </LegalSection>

        <LegalSection number={9} title="Content, ratings and reviews">
          <p>
            You keep ownership of the content you put into the services, such as photos, messages, reviews and business information.
            You give us and the store a licence to host, use and display that content to run the services, including showing it to
            the other people involved in an order. You are responsible for your content and confirm that you have the right to share
            it. We may remove content that breaks these terms. Ratings and reviews should be honest and based on a real delivery.
          </p>
        </LegalSection>

        <LegalSection number={10} title="Third-party services">
          <p>
            The services rely on third parties, including Stripe for card payments, Google Maps and OpenStreetMap-based services for
            maps, address search and routing, Google for push notifications and website translation, an email delivery provider,
            and, where a store turns them on, Telegram and WhatsApp. Their own terms apply when you use them, and we are not
            responsible for them. They may change or become unavailable, and part of the services may be affected when they do.
          </p>
        </LegalSection>

        <LegalSection number={11} title="Our intellectual property">
          <p>
            The services, including the software, design, trademarks and content that we provide, belong to us or our licensors. We
            give you a limited, non-exclusive, non-transferable right to use the services for their intended purpose, as long as you
            follow these terms.
          </p>
        </LegalSection>

        <LegalSection number={12} title="Availability">
          <p>
            We work to keep the services running, but we do not promise that they will be uninterrupted, error-free or available at
            any particular time. We may carry out maintenance, change features, or stop offering part of the services. Maps, location
            and estimates depend on third parties and your device, and may be inaccurate or delayed.
          </p>
        </LegalSection>

        <LegalSection number={13} title="Disclaimers" shaded>
          <p>
            To the fullest extent the law allows, the services are provided "as is" and "as available", without warranties of any kind,
            whether express or implied, including warranties of merchantability, fitness for a particular purpose and
            non-infringement. We do not warrant the goods, services, prices or conduct of any store, driver or customer. Nothing in
            these terms limits any right you have under law that cannot be excluded.
          </p>
        </LegalSection>

        <LegalSection number={14} title="Limitation of liability">
          <p>
            To the maximum extent the law allows, Routeit will not be liable for indirect, incidental, special, consequential or
            punitive damages, or for loss of profits, revenue, data or goodwill, arising from your use of the services. We are not
            liable for the acts or omissions of stores, drivers, customers or third-party providers. Our total liability to you for
            all claims relating to the services is limited to the amount you paid to us for the services in the twelve months before
            the event that gave rise to the claim. Some places do
            not allow certain limits, so some of this may not apply to you.
          </p>
        </LegalSection>

        <LegalSection number={15} title="Indemnity">
          <p>
            You agree to compensate us for claims, losses and costs (including reasonable legal fees) brought by a third party and
            arising from your breach of these terms, your content, or your misuse of the services, except to the extent we caused
            the loss.
          </p>
        </LegalSection>

        <LegalSection number={16} title="Suspension and termination" shaded>
          <p>
            You can stop using the services and delete your account at any time. We may suspend or end your access, or remove
            content, if you break these terms, if we reasonably suspect fraud or misuse, if we must do so by law, or if a payment is
            overdue. Where reasonable we will tell you why. The sections that by their nature should continue after termination will
            continue, including those on content, payments owed, disclaimers, liability and disputes.
          </p>
        </LegalSection>

        <LegalSection number={17} title="Changes to these terms">
          <p>
            We may update these terms from time to time. We will change the "last updated" date, and if a change is significant we
            will tell you in the app or by email before it takes effect. If you keep using the services after a change takes effect,
            you accept the updated terms.
          </p>
        </LegalSection>

        <LegalSection number={18} title="Governing law and disputes">
          <p>
            These terms are governed by the laws of the State of California, United States, without regard to its conflict of laws
            rules. Any dispute between you and us will be resolved by binding arbitration on an individual basis, and you waive any
            right to take part in a class action, except where the law does not allow this. Before starting an arbitration,
            contact us so we can try to resolve the matter directly. Either of us may bring an individual claim in small claims
            court. Nothing here removes any right you have under mandatory consumer law where you live.
          </p>
        </LegalSection>

        <LegalSection number={19} title="Contact us" shaded>
          <p>If you have questions about these terms, contact:</p>
          <LegalSubheading>
            <Keep>{LEGAL_COMPANY_NAME}</Keep> (Routeit)
          </LegalSubheading>
          <div className="space-y-1">
            <p>
              <Keep>{LEGAL_ADDRESS}</Keep>
            </p>
            <p>
              Email:{' '}
              <a href={`mailto:${SUPPORT_EMAIL}`} className={inlineLink}>
                {SUPPORT_EMAIL}
              </a>
            </p>
            <p>
              Phone:{' '}
              <a href={LEGAL_PHONE_HREF} className={inlineLink}>
                {LEGAL_PHONE_DISPLAY}
              </a>
            </p>
          </div>
        </LegalSection>
      </LegalPage>
    </>
  );
};

export default TermsAndConditionsView;
