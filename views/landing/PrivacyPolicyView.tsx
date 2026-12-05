import React from 'react';
import Markdown from '../../components/common/Markdown';
import SEO from '../../components/common/SEO';
import { usePublishedLegalDocument } from '../../components/landing/useMarketingContent';
import { Link } from 'react-router-dom';
import { SUPPORT_EMAIL } from '../../data/supportContact';
import { Keep, LegalItem, LegalList, LegalPage, LegalSection, LegalSubheading } from './legal/LegalDocument';
import { DELETION_RESPONSE_DAYS, LEGAL_ADDRESS, LEGAL_COMPANY_NAME } from './legal/legalCompany';

interface PrivacyPolicyViewProps {
  onBack: () => void;
}

const SEO_DESCRIPTION =
  "How Routeit collects, uses and shares personal information across Routeit's websites, platform and mobile apps, and the choices you have.";

const inlineLink = 'font-bold text-[#2548AB] underline decoration-blue-200 underline-offset-4 hover:decoration-[#2548AB]';

const PrivacyPolicyView: React.FC<PrivacyPolicyViewProps> = ({ onBack }) => {
  // A published version replaces this page's built-in copy. Until an admin
  // publishes one, `document` is null and everything below renders.
  const { document: publishedDocument } = usePublishedLegalDocument('privacy');

  if (publishedDocument) {
    return (
      <div className="pt-24 pb-16 min-h-screen bg-white">
        <SEO
          title="Privacy policy | Routeit"
          description={SEO_DESCRIPTION}
          keywords="routeit privacy policy, personal information"
        />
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
      <SEO
        title="Privacy policy | Routeit"
        description={SEO_DESCRIPTION}
        keywords="routeit privacy policy, personal information"
      />
      <LegalPage
        titleStart="Privacy"
        titleEnd="policy."
        intro={
          <p>
            This policy explains what personal information Routeit handles, why, who it is shared with, and the choices you have. It
            covers our websites, the merchant dashboard, the driver and customer web portals, the public order-tracking page, and our
            two Android apps, Routeit Go and Routeit Driver.
          </p>
        }
      >
        <LegalSection id="who-we-are" number={1} title="Who we are and our two roles">
          <p>
            Routeit is operated by <Keep>{LEGAL_COMPANY_NAME}</Keep>, <Keep>{LEGAL_ADDRESS}</Keep> ("Routeit", "we", "us" or "our").
            Routeit is delivery-management software. Independent businesses ("stores") use it to take orders, dispatch drivers and
            follow deliveries.
          </p>
          <p>We act in two different roles, depending on who you are:</p>
          <LegalList>
            <LegalItem label="If you are a customer or a driver of a store">
              The store decides why and how your information is used for its orders and deliveries. Routeit processes that information
              on the store's behalf, to run the software. The store has its own privacy practices, and you should ask the store about
              them.
            </LegalItem>
            <LegalItem label="If you are a merchant (store owner or staff member) or a visitor to our websites">
              Routeit decides why and how your information is used, and this policy applies to us directly.
            </LegalItem>
          </LegalList>
          <p>
            The two apps are: <span className="font-bold text-slate-800">Routeit Go</span>, the customer app used to place orders with a
            store and follow a delivery; and <span className="font-bold text-slate-800">Routeit Driver</span>, the driver app used to
            accept and complete deliveries for a store.
          </p>
        </LegalSection>

        <LegalSection number={2} title="Information we collect" shaded>
          <LegalSubheading>Merchant owners and staff</LegalSubheading>
          <LegalList>
            <LegalItem>Name, email address, phone number, password and profile photo.</LegalItem>
            <LegalItem>Business details, such as the store's name, address, branding and settings.</LegalItem>
            <LegalItem>
              Billing details, such as the billing name, email and address you give us, and the invoices and subscription records we
              issue. Card payments for subscriptions are collected by Stripe, so we do not receive or store full card numbers.
            </LegalItem>
            <LegalItem>
              Staff and role settings, notification preferences, and records of activity in the dashboard, such as the devices and IP
              addresses used to sign in.
            </LegalItem>
          </LegalList>

          <LegalSubheading>Drivers</LegalSubheading>
          <LegalList>
            <LegalItem>Name, email address, phone number, password, profile photo and home address.</LegalItem>
            <LegalItem>Emergency contact details, if you provide them.</LegalItem>
            <LegalItem>
              Vehicle details, and photos or copies of identity, driving licence, vehicle and insurance documents that the store or
              Routeit needs in order to verify you.
            </LegalItem>
            <LegalItem>Bank or payout details, so the store can pay you.</LegalItem>
            <LegalItem>Delivery history, earnings, payouts, ratings and reviews.</LegalItem>
            <LegalItem>Your location while you are on duty. See section 4.</LegalItem>
          </LegalList>

          <LegalSubheading>Customers</LegalSubheading>
          <LegalList>
            <LegalItem>Name, email address, phone number, password and profile photo.</LegalItem>
            <LegalItem>
              Saved addresses and map pins, delivery instructions and delivery preferences, including your approximate location if you
              allow the app to suggest your address.
            </LegalItem>
            <LegalItem>Order contents, order history, status updates and receipts.</LegalItem>
            <LegalItem>
              Payment information: the card brand, last four digits, expiry date and cardholder name of cards you save, and wallet
              balances and transactions. Card payments are processed by Stripe, and we do not store full card numbers.
            </LegalItem>
            <LegalItem>Loyalty points, coupons, and your marketing preference.</LegalItem>
            <LegalItem>Ratings, reviews and feedback you give about a delivery.</LegalItem>
          </LegalList>

          <LegalSubheading>People tracking an order</LegalSubheading>
          <p>
            Anyone with a tracking link, or who finds an order with the order number and the contact detail on it, can see the order's
            status, route, delivery details and, while it is under way, the driver's live position. We handle the contact detail you
            type in to look up an order only to find that order.
          </p>

          <LegalSubheading>Everyone: messages, photos and support</LegalSubheading>
          <LegalList>
            <LegalItem>Chat messages sent between customers, drivers and store staff about an order.</LegalItem>
            <LegalItem>Support tickets, and the images or files you attach to them.</LegalItem>
            <LegalItem>
              Photos you choose to send: profile photos, proof-of-delivery photos, document photos and images attached to support
              requests.
            </LegalItem>
            <LegalItem>A record of in-app call attempts, such as who called whom, when, and whether the call was answered.</LegalItem>
          </LegalList>

          <LegalSubheading>Device and usage information</LegalSubheading>
          <LegalList>
            <LegalItem>
              The devices you sign in from (device name and type), IP address, operating system and app version, and when you last
              used the service.
            </LegalItem>
            <LegalItem>
              A push notification token for your device, issued by <Keep>Firebase Cloud Messaging</Keep>, so we can send order, job
              and message notifications.
            </LegalItem>
            <LegalItem>Technical records on our servers, such as errors, which we use to keep the service running.</LegalItem>
          </LegalList>

          <LegalSubheading>Website visitors</LegalSubheading>
          <p>
            Our websites use cookies and browser storage to keep the site working and to remember your choices. See section 11.
          </p>
        </LegalSection>

        <LegalSection number={3} title="How we use information">
          <LegalList>
            <LegalItem>To create and run accounts, and to verify your email address or phone number.</LegalItem>
            <LegalItem>
              To let stores take orders and let drivers and customers complete and follow deliveries, including dispatch, route and
              arrival estimates, and live tracking.
            </LegalItem>
            <LegalItem>To process payments, wallet top-ups, refunds, driver payouts, invoices and receipts.</LegalItem>
            <LegalItem>To verify drivers and their vehicles and documents.</LegalItem>
            <LegalItem>To confirm deliveries through proof of delivery, ratings and reviews.</LegalItem>
            <LegalItem>To send notifications and messages about orders, jobs, support and your account.</LegalItem>
            <LegalItem>To provide support and to resolve disputes.</LegalItem>
            <LegalItem>To detect and prevent fraud, abuse and unsafe behaviour, and to keep the service secure.</LegalItem>
            <LegalItem>To maintain and improve the service.</LegalItem>
            <LegalItem>To send promotions, only where you have chosen to receive them.</LegalItem>
            <LegalItem>To meet legal obligations.</LegalItem>
          </LegalList>
          <p>
            We do not sell personal information, and we do not use it to show you third-party advertising. Our mobile apps do not use
            advertising identifiers.
          </p>
        </LegalSection>

        <LegalSection id="location" number={4} title="Location data">
          <LegalSubheading>Drivers: Routeit Driver</LegalSubheading>
          <p>
            Routeit Driver collects your device's precise location while you are on duty, meaning while you are online or carrying an
            active delivery, so that we can dispatch deliveries and show live tracking. It does this{' '}
            <span className="font-bold text-slate-800">even in the background, when the app is closed or not in use</span>.
          </p>
          <LegalList>
            <LegalItem>
              While you are on duty, your position is shared with the store's team and with the customer whose order you are
              carrying, so that they can follow progress and see an arrival estimate.
            </LegalItem>
            <LegalItem>
              The app shows a notification on your device while it collects location in the background, and explains this before it
              asks for the permission.
            </LegalItem>
            <LegalItem>
              Collection stops when you go offline and have no active delivery. You can also turn the permission off at any time in
              your device settings; without it you cannot be offered or complete deliveries.
            </LegalItem>
            <LegalItem>
              We keep location history for a limited time to resolve disputes and confirm deliveries. See section 9.
            </LegalItem>
          </LegalList>

          <LegalSubheading>Customers: Routeit Go</LegalSubheading>
          <p>
            Routeit Go uses your location only while you are using the app, to suggest your delivery address and centre the map. It
            does not collect location in the background. You can decline the permission and enter an address by hand instead.
          </p>

          <LegalSubheading>Delivery locations and proof of delivery</LegalSubheading>
          <p>
            Pickup and drop-off addresses and map pins are stored with each order. When a driver completes a delivery, the app can
            record the position where proof of delivery was taken, together with a photo, and attach both to the order.
          </p>

          <LegalSubheading>Camera, photos and notifications</LegalSubheading>
          <p>
            The apps ask for the camera to take proof-of-delivery, document and profile photos, and use your device's photo and file
            pickers so that they receive only the items you choose. Notification permission lets us alert you to orders, jobs and
            messages. Each permission can be declined or withdrawn in your device settings.
          </p>
        </LegalSection>

        <LegalSection number={5} title="Who we share information with" shaded>
          <LegalSubheading>Between the store, the driver and the customer</LegalSubheading>
          <p>Deliveries only work if the people involved can see certain information about each other:</p>
          <LegalList>
            <LegalItem subject="The store">
              sees the customer's name, contact details, delivery address, order contents and order history, and the assigned
              driver's name, contact details, vehicle, documents, location while on duty, ratings and delivery history.
            </LegalItem>
            <LegalItem subject="The driver">
              sees what is needed to deliver an order: the customer's name, delivery address and map pin, a contact method,
              delivery instructions, the order's contents and any payment to collect on delivery.
            </LegalItem>
            <LegalItem subject="The customer">
              sees the assigned driver's name, photo, vehicle type and plate, rating and live location while the delivery is under
              way.
            </LegalItem>
          </LegalList>

          <LegalSubheading>Service providers</LegalSubheading>
          <p>We use the following providers, and only share what each one needs:</p>
          <LegalList>
            <LegalItem subject="Stripe">
              processes card payments, wallet top-ups and merchant subscription payments. Depending on how a store is set up, card
              payments from customers may be taken through the store's own Stripe account.
            </LegalItem>
            <LegalItem subject="Google Maps">
              provides maps, address search and routing in the places where the Google Maps service is switched on. Your device or
              browser connects to Google, which may set its own cookies and receives the addresses and map positions being shown.
            </LegalItem>
            <LegalItem subject="OpenStreetMap">
              provides map tiles, and address search (<Keep>Nominatim</Keep>) and route calculation (<Keep>OSRM</Keep>) built on
              OpenStreetMap data. Addresses and coordinates you search for or route between are sent to these services.
            </LegalItem>
            <LegalItem subject="Firebase Cloud Messaging">
              from Google delivers push notifications to your device. It receives your device token and the notification text.
            </LegalItem>
            <LegalItem subject="Email delivery provider">
              sends our emails, such as verification, order and invoice emails. We currently use <Keep>Resend</Keep>. It receives
              the recipient's address and the content of the email.
            </LegalItem>
            <LegalItem subject="Telegram and WhatsApp">
              are used only where a store turns them on to send notifications, and to send some verification codes. The message and
              the recipient's identifier are sent to Telegram, or to WhatsApp (operated by Meta).
            </LegalItem>
            <LegalItem label="Google website translation">
              When you choose another language on our website, the page text is sent to Google to be translated. Google may set its
              own cookies for this.
            </LegalItem>
            <LegalItem subject="Hosting and storage providers">
              store our data and files on our behalf.
            </LegalItem>
          </LegalList>
          <p>These providers handle information under their own terms and privacy policies as well as our arrangements with them.</p>

          <LegalSubheading>Other disclosures</LegalSubheading>
          <p>
            We may disclose information when the law requires it, to respond to valid requests from public authorities, to protect
            the safety, rights or property of our users, the public or Routeit, or in connection with a merger, sale or
            reorganisation of our business.
          </p>
        </LegalSection>

        <LegalSection number={6} title="International transfers">
          <p>
            We are based in the United States, and our servers and service providers may be located there or in other countries. If you
            use Routeit from another country, your information may be sent to and processed in countries whose data protection laws
            differ from yours. Where the law requires a mechanism for such transfers, we will put one in place.
          </p>
        </LegalSection>

        <LegalSection number={7} title="Security">
          <p>
            We use reasonable technical and organisational measures to protect personal information, and we limit access to it to
            people who need it to do their work. No online service can be completely secure, so we cannot guarantee that information
            will never be accessed, lost or misused. Please keep your sign-in details to yourself and tell us if you think your
            account has been misused.
          </p>
        </LegalSection>

        <LegalSection number={8} title="Your choices and rights" shaded>
          <p>
            Depending on where you live, you may have rights over your personal information. Where they apply, they can include the
            right to:
          </p>
          <LegalList>
            <LegalItem label="Access">ask for a copy of the personal information we hold about you.</LegalItem>
            <LegalItem label="Correct">ask us to correct information that is wrong or incomplete.</LegalItem>
            <LegalItem label="Delete">ask us to delete your information. See section 10.</LegalItem>
            <LegalItem label="Object or restrict">object to, or ask us to limit, certain uses of your information.</LegalItem>
            <LegalItem label="Portability">receive your information in a commonly used format.</LegalItem>
            <LegalItem label="Withdraw consent">
              where we rely on your consent, such as for precise location or marketing, withdraw it at any time. Withdrawing consent
              does not affect what happened before.
            </LegalItem>
            <LegalItem label="Complain">to a data protection or consumer authority in your area.</LegalItem>
          </LegalList>
          <p>
            You can edit most of your details in your profile, turn off notifications and marketing messages in the app or your
            device settings, and withdraw location permission in your device settings. To make a request, email us at the address in
            section 14. If you are a customer or driver of a store, we may pass your request to that store, because the store decides
            how your information is used for its orders. We may need to confirm your identity before we act, and some requests may be
            limited by law or by records we must keep.
          </p>
        </LegalSection>

        <LegalSection number={9} title="How long we keep information">
          <p>
            We keep your account information for as long as your account is active. What happens after you delete it is set out in
            section 10. In general:
          </p>
          <LegalList>
            <LegalItem subject="Driver location history">
              is removed automatically once it is older than 90 days, or when you delete your account if that is sooner.
            </LegalItem>
            <LegalItem subject="Order and delivery records">
              are kept by the store, and by us for the store, after an account is deleted, because stores need them for their own
              accounting, tax and dispute purposes. These records can still contain the delivery address, recipient name and phone
              number, notes and proof-of-delivery photo that were entered for that order. They are no longer linked to your account.
            </LegalItem>
            <LegalItem subject="Invoices and billing records">
              that we issue to merchants are kept for as long as we need them for accounting and tax purposes.
            </LegalItem>
            <LegalItem subject="Messages and support tickets">
              stay with the store or with us after deletion, but your name on them is replaced with "Deleted user".
            </LegalItem>
            <LegalItem label="Stores that stop paying">
              If a store's subscription ends, its data is kept and the store can still export it.
            </LegalItem>
          </LegalList>
        </LegalSection>

        <LegalSection id="delete-your-account" number={10} title="Deleting your account and data">
          <p>You can delete your account yourself, and you do not need to contact us:</p>
          <LegalList>
            <LegalItem label="In Routeit Go">
              <Keep>Profile, then Account, then Delete account.</Keep>
            </LegalItem>
            <LegalItem label="In Routeit Driver">
              <Keep>More, then Account, then Delete account.</Keep>
            </LegalItem>
            <LegalItem label="On the web">in your portal, under the delete account option in your profile or security settings.</LegalItem>
            <LegalItem label="If you cannot sign in">
              use the online request form, or email us from the address on the account.
            </LegalItem>
          </LegalList>
          <p>
            Deleting an account is immediate and cannot be undone. It removes your profile details, saved addresses, saved payment
            methods, documents and photos, payout and bank details, location history, notification devices and sign-in sessions, and
            closes the sign-in. Any wallet balance and loyalty points are lost. Store owners who want to close their store's workspace
            should contact us. When you ask us by email or form, we respond within {DELETION_RESPONSE_DAYS} days. The page{' '}
            <Link to="/delete-account" className={inlineLink}>
              how to delete your account
            </Link>{' '}
            lists the steps and what is kept.
          </p>
        </LegalSection>

        <LegalSection id="cookies" number={11} title="Cookies and browser storage" shaded>
          <p>On our websites we use a small number of cookies and items of browser storage:</p>
          <LegalList>
            <LegalItem label="Signing in">
              to keep you signed in to your dashboard or portal, and to take you back to the right place after you sign in.
            </LegalItem>
            <LegalItem label="Preferences">
              to remember choices such as your language, dashboard layout and low-data mode.
            </LegalItem>
            <LegalItem label="Language">
              When you choose another language, the choice is saved in your browser and Google's translation service sets its own
              cookie.
            </LegalItem>
            <LegalItem label="Maps and payments">
              Google Maps, OpenStreetMap map tiles and Stripe may set their own cookies or receive your device details when you use a
              page that shows a map or takes a payment.
            </LegalItem>
          </LegalList>
          <p>
            We do not use advertising cookies, and we do not use third-party analytics tools on our websites. You can block or delete
            cookies in your browser settings, but parts of the service, such as staying signed in, may stop working.
          </p>
        </LegalSection>

        <LegalSection number={12} title="Children">
          <p>
            Our services are not directed to children. You must be at least 18 years old to create an account. We do not knowingly
            collect personal information from children. If you believe a child has given us personal information, contact us and we
            will delete it.
          </p>
        </LegalSection>

        <LegalSection number={13} title="Changes to this policy">
          <p>
            We may update this policy from time to time. When we do, we change the "last updated" date at the top of this page. If a
            change is significant, we will tell you in the app or by email before it takes effect.
          </p>
        </LegalSection>

        <LegalSection id="contact" number={14} title="Contact us" shaded>
          <p>For questions about this policy, or to make a request about your information, contact:</p>
          <div className="space-y-1">
            <p className="font-bold text-slate-800">
              <Keep>{LEGAL_COMPANY_NAME}</Keep> (Routeit)
            </p>
            <p>
              <Keep>{LEGAL_ADDRESS}</Keep>
            </p>
            <p>
              Email:{' '}
              <a href={`mailto:${SUPPORT_EMAIL}?subject=Privacy%20enquiry`} className={inlineLink}>
                {SUPPORT_EMAIL}
              </a>
            </p>
          </div>
        </LegalSection>
      </LegalPage>
    </>
  );
};

export default PrivacyPolicyView;
