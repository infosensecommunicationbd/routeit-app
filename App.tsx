import React, { useState, useEffect, useMemo } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Language } from './types';
import { getAuthSession, detectCrossDomainLogout, trySsoExchange, refreshPlatformAuthUser, ACTOR_HOMES, type ActorType } from './services/auth';
import { detectDomain, DomainInfo } from './services/tenant';
import { consumeImpersonationHandoff } from './services/impersonation';
import { rememberUserEnteredText, splitUserEnteredText } from './utils/userEnteredText';
import { toSentenceCase } from './utils/sentenceCase';
import { isGoogleTranslationActive } from './services/siteTranslateState';
import { SITE_TRANSLATE_RESTORED_EVENT } from './services/siteTranslate';
import SiteTranslateManager from './components/common/SiteTranslateManager';
import SplashLoader from './components/common/SplashLoader';
import { RouteErrorBoundary } from './components/common/RouteErrorBoundary';
import { lazyPage } from './components/common/lazyPage';

// Propagate logouts between routeit.live and its subdomains (runs once at module load)
detectCrossDomainLogout();

// Every route area below is loaded on demand (see components/common/lazyPage),
// so a visitor only downloads the code for the area they actually open. The
// auth session, tenant detection, providers and the sentence-case pass stay
// eager because they must run before the first route renders.

// Layouts
const LandingLayout = lazyPage(() => import('./layouts/LandingLayout'), { fullScreen: true });
const DashboardLayout = lazyPage(() => import('./views/dashboard/layout/DashboardLayout'), { fullScreen: true });

// Landing Views
const HomeView = lazyPage(() => import('./views/landing/HomeView'));
const PricingView = lazyPage(() => import('./views/landing/PricingView'));
const PricingCompareView = lazyPage(() => import('./views/landing/PricingCompareView'));
const PartnersView = lazyPage(() => import('./views/landing/PartnersView'));
const IntegrationsView = lazyPage(() => import('./views/landing/IntegrationsView'));
const CaseStudiesView = lazyPage(() => import('./views/landing/CaseStudiesView'));
const FAQView = lazyPage(() => import('./views/landing/FAQView'));
const HelpCenterView = lazyPage(() => import('./views/landing/HelpCenterView'));
const HelpArticleView = lazyPage(() => import('./views/landing/HelpArticleView'));
const HelpSupportView = lazyPage(() => import('./views/landing/helpSupport/HelpSupportView'));
const GuestTicketView = lazyPage(() => import('./views/landing/helpSupport/GuestTicketView'));
const SupportLayout = lazyPage(() => import('./layouts/SupportLayout'), { fullScreen: true });
const ApiView = lazyPage(() => import('./views/landing/ApiView'));
const ComplianceView = lazyPage(() => import('./views/landing/ComplianceView'));
const DownloadAppView = lazyPage(() => import('./views/landing/DownloadAppView'));
const FeaturesView = lazyPage(() => import('./views/landing/FeaturesView'));
const FeatureDetailView = lazyPage(() => import('./views/landing/FeatureDetailView'));
const ProfileView = lazyPage(() => import('./views/landing/ProfileView'));
const ServiceDetailView = lazyPage(() => import('./views/landing/ServiceDetailView'));
const TrackOrderView = lazyPage(() => import('./views/landing/TrackOrderView'), { fullScreen: true });
const BlogListView = lazyPage(() => import('./views/landing/BlogListView'));
const BlogDetailView = lazyPage(() => import('./views/landing/BlogDetailView'));
const ContactView = lazyPage(() => import('./views/landing/ContactView'));
const TermsAndConditionsView = lazyPage(() => import('./views/landing/TermsAndConditionsView'));
const PrivacyPolicyView = lazyPage(() => import('./views/landing/PrivacyPolicyView'));
const DeleteAccountView = lazyPage(() => import('./views/landing/DeleteAccountView'));
const ServicesListView = lazyPage(() => import('./views/landing/ServicesListView'));

// Auth Views
const LoginView = lazyPage(() => import('./views/auth/LoginView'), { fullScreen: true });
const SignupView = lazyPage(() => import('./views/auth/SignupView'), { fullScreen: true });
const TenantLoginPage = lazyPage(() => import('./views/auth/TenantLoginPage'), { fullScreen: true });
const TenantSignupPage = lazyPage(() => import('./views/auth/TenantSignupPage'), { fullScreen: true });
const TenantPortalHomeView = lazyPage(() => import('./views/auth/TenantPortalHomeView'), { fullScreen: true });
const MerchantLoginPage = lazyPage(() => import('./views/auth/MerchantLoginPage'), { fullScreen: true });

// Tenant role dashboards (driver + customer)
const DriverDashboardLayout = lazyPage(() => import('./views/tenant/driver/layout/DriverDashboardLayout'), { fullScreen: true });
const DriverOnboardingGate = lazyPage(() => import('./views/tenant/driver/system/DriverOnboardingGate'), { fullScreen: true });
const DriverOnboardingProvider = lazyPage(() => import('./views/tenant/driver/system/DriverOnboardingContext').then((m) => ({ default: m.DriverOnboardingProvider })), { fullScreen: true });
const DriverVerificationLayout = lazyPage(() => import('./views/tenant/driver/verification/DriverVerificationLayout'), { fullScreen: true });
const VerificationIndex = lazyPage(() => import('./views/tenant/driver/verification/steps/VerificationIndex'));
const DetailsStep = lazyPage(() => import('./views/tenant/driver/verification/steps/DetailsStep'));
const VehicleStep = lazyPage(() => import('./views/tenant/driver/verification/steps/VehicleStep'));
const PayoutStep = lazyPage(() => import('./views/tenant/driver/verification/steps/PayoutStep'));
const ReviewStep = lazyPage(() => import('./views/tenant/driver/verification/steps/ReviewStep'));
const DriverDashboardHome = lazyPage(() => import('./views/tenant/driver/DriverDashboardHome'));
const DriverDeliveriesView = lazyPage(() => import('./views/tenant/driver/DriverDeliveriesView'));
const DriverOrdersView = lazyPage(() => import('./views/tenant/driver/orders/DriverOrdersView'));
const DriverEarningsView = lazyPage(() => import('./views/tenant/driver/DriverEarningsView'));
const DriverReviewsView = lazyPage(() => import('./views/tenant/driver/DriverReviewsView'));
const DriverPolicyView = lazyPage(() => import('./views/tenant/driver/DriverPolicyView'));
const DriverActivityLogView = lazyPage(() => import('./views/tenant/driver/DriverActivityLogView'));
const DriverSettingsView = lazyPage(() => import('./views/tenant/driver/DriverSettingsView'));
const DriverNotificationsView = lazyPage(() => import('./views/tenant/driver/DriverNotificationsView'));
const DriverDispatchView = lazyPage(() => import('./views/tenant/driver/DriverDispatchView'));
const DriverReferralsView = lazyPage(() => import('./views/tenant/driver/DriverReferralsView'));
const CustomerDashboardLayout = lazyPage(() => import('./views/tenant/customer/layout/CustomerDashboardLayout'), { fullScreen: true });
const CustomerDashboardHome = lazyPage(() => import('./views/tenant/customer/CustomerDashboardHome'));
const CustomerOrdersView = lazyPage(() => import('./views/tenant/customer/CustomerOrdersView'));
const CustomerOrderDetailsView = lazyPage(() => import('./views/tenant/customer/CustomerOrderDetailsView'));
const CustomerDriverProfileView = lazyPage(() => import('./views/tenant/customer/CustomerDriverProfileView'));
const CustomerAddressesView = lazyPage(() => import('./views/tenant/customer/CustomerAddressesView'));
const CustomerProfileView = lazyPage(() => import('./views/tenant/customer/CustomerProfileView'));
const CustomerWalletView = lazyPage(() => import('./views/tenant/customer/CustomerWalletView'));
const CustomerRewardsView = lazyPage(() => import('./views/tenant/customer/CustomerRewardsView'));
const CustomerSupportView = lazyPage(() => import('./views/tenant/customer/CustomerSupportView'));
const DriverSupportView = lazyPage(() => import('./views/tenant/driver/DriverSupportView'));
const CustomerNotificationsView = lazyPage(() => import('./views/tenant/customer/CustomerNotificationsView'));
const ForgotPasswordView = lazyPage(() => import('./views/auth/ForgotPasswordView'), { fullScreen: true });
const ResetPasswordView = lazyPage(() => import('./views/auth/ResetPasswordView'), { fullScreen: true });
const VerifyEmailView = lazyPage(() => import('./views/auth/VerifyEmailView'), { fullScreen: true });
const AdminLayout = lazyPage(() => import('./views/admin/AdminLayout'), { fullScreen: true });
const AdminDashboardView = lazyPage(() => import('./views/admin/AdminDashboardView'));
const AdminMerchantsView = lazyPage(() => import('./views/admin/AdminMerchantsView'));
const AdminMapProvidersView = lazyPage(() => import('./views/admin/AdminMapProvidersView'));
const AdminIntegrationVisibilityView = lazyPage(() => import('./views/admin/AdminIntegrationVisibilityView'));
const AdminDeliveryPricingView = lazyPage(() => import('./views/admin/AdminDeliveryPricingView'));
const AdminVerificationView = lazyPage(() => import('./views/admin/AdminVerificationView'));
const AdminHelpCenterView = lazyPage(() => import('./views/admin/AdminHelpCenterView'));
const AdminSupportTicketsView = lazyPage(() => import('./views/admin/AdminSupportTicketsView'));
const AdminPayoutsView = lazyPage(() => import('./views/admin/AdminPayoutsView'));
const AdminWhitelabelView = lazyPage(() => import('./views/admin/AdminWhitelabelView'));
const AdminTeamView = lazyPage(() => import('./views/admin/AdminTeamView'));
const AdminAuditLogView = lazyPage(() => import('./views/admin/AdminAuditLogView'));
const AdminAnalyticsView = lazyPage(() => import('./views/admin/AdminAnalyticsView'));
const AdminHealthView = lazyPage(() => import('./views/admin/AdminHealthView'));
const AdminPlansView = lazyPage(() => import('./views/admin/AdminPlansView'));
const AdminSubscriptionsView = lazyPage(() => import('./views/admin/AdminSubscriptionsView'));
const AdminPlanRequestsView = lazyPage(() => import('./views/admin/AdminPlanRequestsView'));
const AdminInvoicesView = lazyPage(() => import('./views/admin/AdminInvoicesView'));
const PlatformInvoiceView = lazyPage(() => import('./views/billing/PlatformInvoiceView'), { fullScreen: true });
const AdminCampaignsView = lazyPage(() => import('./views/admin/AdminCampaignsView'));
const AdminCouponsView = lazyPage(() => import('./views/admin/AdminCouponsView'));
const AdminRevenueView = lazyPage(() => import('./views/admin/AdminRevenueView'));
const AdminStripeKeysView = lazyPage(() => import('./views/admin/stripe/AdminStripeKeysView'));
const AdminApprovalsView = lazyPage(() => import('./views/admin/AdminApprovalsView'));
const AdminFeatureFlagsView = lazyPage(() => import('./views/admin/AdminFeatureFlagsView'));
const AdminReleasesView = lazyPage(() => import('./views/admin/AdminReleasesView'));
const AdminPlatformSettingsView = lazyPage(() => import('./views/admin/AdminPlatformSettingsView'));
const AdminNotificationTemplatesView = lazyPage(() => import('./views/admin/AdminNotificationTemplatesView'));
const AdminEscalationsView = lazyPage(() => import('./views/admin/AdminEscalationsView'));
const AdminBlocklistView = lazyPage(() => import('./views/admin/AdminBlocklistView'));
const AdminDataRequestsView = lazyPage(() => import('./views/admin/AdminDataRequestsView'));
const AdminBlogView = lazyPage(() => import('./views/admin/AdminBlogView'));
const AdminLegalView = lazyPage(() => import('./views/admin/AdminLegalView'));
const ProgressReportView = lazyPage(() => import('./views/landing/ProgressReportView'));

// Dashboard Views
const DashboardHome = lazyPage(() => import('./views/dashboard/home/DashboardHome'));
const OrdersView = lazyPage(() => import('./views/dashboard/orders/OrdersView'));
const OrderDetailPage = lazyPage(() => import('./views/dashboard/orders/OrderDetailPage'));
const DeliveriesView = lazyPage(() => import('./views/dashboard/deliveries/DeliveriesView'));
const DriversView = lazyPage(() => import('./views/dashboard/drivers/DriversView'));
const DriverPayoutsView = lazyPage(() => import('./views/dashboard/driver-payouts/DriverPayoutsView'));
const DriverDetailPage = lazyPage(() => import('./views/dashboard/drivers/DriverDetailPage'));
const DriverEditPage = lazyPage(() => import('./views/dashboard/drivers/DriverEditPage'));
const CustomersView = lazyPage(() => import('./views/dashboard/customers/CustomersView'));
const CustomerDetailPage = lazyPage(() => import('./views/dashboard/customers/CustomerDetailPage'));
const CustomerEditPage = lazyPage(() => import('./views/dashboard/customers/CustomerEditPage'));
const InventoryView = lazyPage(() => import('./views/dashboard/inventory/InventoryView'));
const StockHistoryView = lazyPage(() => import('./views/dashboard/inventory/StockHistoryView'));
const InventoryScanView = lazyPage(() => import('./views/dashboard/inventory/scan/ScanView'));
const SuppliersView = lazyPage(() => import('./views/dashboard/inventory/suppliers/SuppliersView'));
const PurchaseOrdersView = lazyPage(() => import('./views/dashboard/inventory/purchase-orders/PurchaseOrdersView'));
const StocktakesView = lazyPage(() => import('./views/dashboard/inventory/stocktakes/StocktakesView'));
const LowStockView = lazyPage(() => import('./views/dashboard/inventory/low-stock/LowStockView'));
const CategoriesView = lazyPage(() => import('./views/dashboard/inventory/categories/CategoriesView'));
const AttributesView = lazyPage(() => import('./views/dashboard/inventory/attributes/AttributesView'));
const AnalyticsView = lazyPage(() => import('./views/dashboard/AnalyticsView'));
const SettingsView = lazyPage(() => import('./views/dashboard/SettingsView'));
const PaymentsView = lazyPage(() => import('./views/dashboard/payments/PaymentsView'));
const NotificationsView = lazyPage(() => import('./views/dashboard/NotificationsView'));
const DashboardProfileView = lazyPage(() => import('./views/dashboard/profile/ProfileView'));
const McpAuthorizePage = lazyPage(() => import('./views/mcp/McpAuthorizePage'), { fullScreen: true });
const TeamInvitePage = lazyPage(() => import('./views/auth/TeamInvitePage'), { fullScreen: true });
const DashboardActivityLogView = lazyPage(() => import('./views/dashboard/profile/ActivityLogView'));
const SupportView = lazyPage(() => import('./views/dashboard/support/SupportView'));
const ScannerView = lazyPage(() => import('./views/dashboard/scanner/ScannerView'));
const AdvancedCreateOrderView = lazyPage(() => import('./views/dashboard/orders/AdvancedCreateOrderView'), { fullScreen: true });
const BulkImportView = lazyPage(() => import('./views/dashboard/deliveries/BulkImportView'), { fullScreen: true });

// Common
import NotFoundView from './components/common/NotFoundView';
const PublicTrackView = lazyPage(() => import('./views/tracking/PublicTrackView'), { fullScreen: true });
import { MapModalProvider } from './components/common/MapModalProvider';
import { ActorGuard } from './components/common/ActorGuard';
const SubscriptionGate = lazyPage(() => import('./views/dashboard/subscribe/SubscriptionGate'), { fullScreen: true });
const SubscribeView = lazyPage(() => import('./views/dashboard/subscribe/SubscribeView'), { fullScreen: true });
import { ActiveBranchProvider } from './components/common/ActiveBranchProvider';

// Registers the driver-module translation dictionary as soon as the app boots
// so `useTranslator` resolves keys for both en and km on first render.
import './i18n/driverDictionary';

// A support handoff arrives as a URL fragment carrying a short-lived token.
// Consumed at module load, before any component reads the auth session, so
// the first render already has the impersonated session installed.
consumeImpersonationHandoff();

// The signed-in account's own name, email and workspace name come from
// storage, not a fetch, and paint before any request returns — remember them
// so the sentence-case pass shows them as typed from the first frame.
rememberUserEnteredText(getAuthSession());

const domainInfo: DomainInfo = detectDomain();

// The landing page is the most common first visit: start fetching its layout
// and home page now, in parallel with the sign-in check, instead of one after
// the other once the routes render.
if (!domainInfo.isTenantDomain && window.location.pathname === '/') {
  LandingLayout.preload();
  HomeView.preload();
}

// Wrapper so the blog detail route can read the :id param from the URL.
// Must be a component (not inline JSX) because hooks can't run in JSX.
const BlogDetailWrapper: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  return <BlogDetailView blogId={id ?? ''} onNavigateBlog={() => {}} />;
};

const SENTENCE_CASE_SKIP_SELECTOR = 'script, style, noscript, code, pre, kbd, samp, textarea, svg, .text-brand-gradient, [data-no-sentence-case="true"]';
const TEXT_ATTRIBUTES_TO_NORMALIZE = ['placeholder', 'title', 'aria-label', 'alt'] as const;


/**
 * Sentence-case `value`, but hand back every user-entered span in it (names,
 * plates, emails, addresses… remembered from API payloads, see
 * utils/userEnteredText) exactly as typed. The text after such a span carries
 * on the sentence, so it is not capitalized.
 */
const toSentenceCaseKeepingUserText = (value: string, continuesSentence = false): string => {
  const spans = splitUserEnteredText(value);
  if (!spans) return toSentenceCase(value, continuesSentence);
  let continues = continuesSentence;
  let result = '';
  for (const span of spans) {
    result += span.userEntered ? span.text : toSentenceCase(span.text, continues);
    if (/[\p{L}\p{N}]/u.test(span.text)) continues = true;
  }
  return result;
};

const shouldSkipTextNode = (node: Text): boolean => {
  const parent = node.parentElement;
  if (!parent) return true;
  if (parent.closest(SENTENCE_CASE_SKIP_SELECTOR)) return true;
  // Skip short, purely-lowercase text nodes — these are almost always
  // JSX pluralization suffixes like {n !== 1 ? 's' : ''} that end up as
  // standalone DOM text nodes; capitalizing them produces "orderS", "itemS", etc.
  const value = node.nodeValue;
  if (value && value.length <= 3 && /^[a-z]+$/.test(value)) return true;
  // Two capitals on their own are a code, not a word: avatar initials ("DW"),
  // a state or country ("CA", "US"). Sentence-casing them gave "Dw" and "Ca".
  if (value && /^\s*[A-Z]{2}\s*$/.test(value)) return true;
  return false;
};

/**
 * Words or numbers before this node inside the same element. A bullet or
 * icon glyph ("● Active") does not start a sentence, so it does not count.
 */
const hasTextBefore = (node: Text): boolean => {
  let sibling = node.previousSibling;
  while (sibling) {
    const before = sibling.textContent ?? '';
    if (/[A-Za-z0-9]/.test(before)) {
      // Text that follows a finished sentence starts a new one: "Looks good?"
      // then " We'll match you…" in the next node is not a continuation.
      return !/[.!?]["'”’)\]]*\s*$/.test(before);
    }
    sibling = sibling.previousSibling;
  }
  // A count set in its own element, with the words after it in the next one:
  // <b>499</b><span>of 500 orders left</span>. Written lowercase after a
  // number, the words carry the phrase on ("499 Of 500" was wrong).
  const startsLowercase = /^\s*[a-z]/.test(node.nodeValue ?? '');
  if (startsLowercase && node.parentElement?.firstChild === node) {
    const before = node.parentElement.previousSibling?.textContent?.trim() ?? '';
    if (/\d$/.test(before)) return true;
  }
  return false;
};

const normalizeTextNode = (node: Text) => {
  if (shouldSkipTextNode(node)) return;
  const current = node.nodeValue;
  if (!current) return;
  const normalized = toSentenceCaseKeepingUserText(current, hasTextBefore(node));
  if (normalized !== current) {
    node.nodeValue = normalized;
  }
};

const normalizeElementAttributes = (element: Element) => {
  if (element.matches(SENTENCE_CASE_SKIP_SELECTOR)) return;

  TEXT_ATTRIBUTES_TO_NORMALIZE.forEach((attributeName) => {
    const value = element.getAttribute(attributeName);
    if (!value) return;
    const normalized = toSentenceCaseKeepingUserText(value);
    if (normalized !== value) {
      element.setAttribute(attributeName, normalized);
    }
  });

  if (element instanceof HTMLInputElement && ['button', 'submit', 'reset'].includes(element.type)) {
    const normalizedValue = toSentenceCase(element.value);
    if (normalizedValue !== element.value) {
      element.value = normalizedValue;
    }
  }
};

const normalizeNodeTree = (root: Node) => {
  // While Google Translate has the page, leave every node alone: re-casing
  // translated text would change it, and Google would then translate that
  // change again in a loop. The English text is tidied when it comes back.
  if (isGoogleTranslationActive()) return;
  if (root.nodeType === Node.TEXT_NODE) {
    normalizeTextNode(root as Text);
    return;
  }

  if (root.nodeType !== Node.ELEMENT_NODE) return;
  normalizeElementAttributes(root as Element);

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let currentNode: Node | null = walker.nextNode();
  while (currentNode) {
    if (currentNode.nodeType === Node.TEXT_NODE) {
      normalizeTextNode(currentNode as Text);
    } else if (currentNode.nodeType === Node.ELEMENT_NODE) {
      normalizeElementAttributes(currentNode as Element);
    }
    currentNode = walker.nextNode();
  }
};

const GlobalSentenceCaseManager = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    const root = document.body;
    normalizeNodeTree(root);

    const observer = new MutationObserver((mutations) => {
      if (isGoogleTranslationActive()) return; // see normalizeNodeTree
      mutations.forEach((mutation) => {
        if (mutation.type === 'characterData') {
          normalizeTextNode(mutation.target as Text);
          return;
        }

        if (mutation.type === 'attributes') {
          normalizeElementAttributes(mutation.target as Element);
          return;
        }

        mutation.addedNodes.forEach((node) => normalizeNodeTree(node));
      });
    });

    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['placeholder', 'title', 'aria-label', 'alt', 'value'],
    });

    // What a person types into a form is shown back to them before it has
    // been saved — a review step, a preview card, a summary line. Until the
    // API echoes it there is nothing to recognise it by, so a guest named
    // "OQ Walkin Pat" read "Oq walkin pat" on the order review. Remember a
    // field's text when the person leaves it.
    const rememberTypedText = (event: Event) => {
      const field = event.target;
      const isTextInput = field instanceof HTMLInputElement && (field.type === 'text' || field.type === 'tel');
      if (!isTextInput && !(field instanceof HTMLTextAreaElement)) return;
      // A search or filter box holds a query, not a name: a typed "Delivered"
      // must not pin the capital of that word everywhere else on the page.
      const role = field.getAttribute('role') ?? '';
      const hint = `${field.getAttribute('placeholder') ?? ''} ${field.getAttribute('aria-label') ?? ''}`;
      if (role === 'searchbox' || role === 'combobox' || /\b(search|filter)\b/i.test(hint)) return;
      const typed = field.value.trim();
      if (typed.length >= 2) rememberUserEnteredText({ name: typed });
    };
    document.addEventListener('focusout', rememberTypedText, true);

    // Text React rendered while a translation was on was skipped above; case
    // it once the English page is back.
    const tidyAfterRestore = () => normalizeNodeTree(document.body);
    window.addEventListener(SITE_TRANSLATE_RESTORED_EVENT, tidyAfterRestore);

    return () => {
      observer.disconnect();
      document.removeEventListener('focusout', rememberTypedText, true);
      window.removeEventListener(SITE_TRANSLATE_RESTORED_EVENT, tidyAfterRestore);
    };
  }, [pathname]);

  return <SiteTranslateManager />;
};

const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const RevealManager = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    const pending = '.reveal:not(.active)';
    // Threshold 0: a section taller than ten screens never reaches a 10%
    // overlap, and would stay hidden.
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) entry.target.classList.add('active');
      });
    }, { threshold: 0, rootMargin: '0px 0px -50px 0px' });

    const watch = (root: ParentNode) => {
      root.querySelectorAll(pending).forEach(el => observer.observe(el));
    };
    watch(document);

    // Pages are loaded on demand, so their sections reach the document after
    // this effect has run. Sections that are never observed stay at opacity 0
    // and the page reads as blank, so pick up everything added later too.
    const additions = new MutationObserver((mutations) => {
      mutations.forEach(mutation => {
        mutation.addedNodes.forEach(node => {
          if (!(node instanceof Element)) return;
          if (node.matches(pending)) observer.observe(node);
          watch(node);
        });
      });
    });
    additions.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      additions.disconnect();
    };
  }, [pathname]);
  return null;
};

/**
 * Decide where to land a logged-in merchant after auth on the apex
 * domain. Merchant owners with a resolved tenant subdomain go straight
 * to their dashboard — the /profile hop in the middle is dead weight
 * (the user's only action there is "Visit my dashboard"). Platform
 * admins still need /profile because that's where their merchants-list
 * lives. Falls back to /profile when the tenant.domain isn't
 * provisioned yet so the user sees the "subdomain is being provisioned"
 * message instead of a broken cross-origin navigation.
 */
function platformPostLoginDestination(): string {
  const session = getAuthSession();
  if (
    session &&
    session.actorType === 'merchant_owner' &&
    session.tenant?.domain
  ) {
    return `${window.location.protocol}//${session.tenant.domain}/dashboard`;
  }
  return '/profile';
}

/** Redirects authenticated users away from login pages */
const AuthRedirectGuard: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const navigate = useNavigate();
  const session = useMemo(() => getAuthSession(), []);

  useEffect(() => {
    if (session) {
      if (domainInfo.isTenantDomain) {
        // Route a logged-in user to THEIR portal home based on actor type.
        // Hardcoding '/dashboard' here sent customers/drivers to the merchant
        // dashboard, where ActorGuard rejected them and force-logged-out — so a
        // customer merely revisiting /customer/login got wiped. Mirrors the
        // actor-home routing already used in the tenant dashboard layouts.
        const home = ACTOR_HOMES[session.actorType as ActorType] ?? '/dashboard';
        navigate(home, { replace: true });
      } else {
        const dest = platformPostLoginDestination();
        if (dest.startsWith('/')) {
          navigate(dest, { replace: true });
        } else {
          // Cross-origin (tenant subdomain) — React Router can't handle this.
          window.location.replace(dest);
        }
      }
    }
  }, [session, navigate]);

  if (session) return null;
  return children;
};

const App: React.FC = () => {
  const [lang] = useState<Language>('en');
  const [scrolled, setScrolled] = useState(false);
  const [ssoChecked, setSsoChecked] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Attempt SSO auto-login at startup if no local session but SSO cookie exists.
  useEffect(() => {
    const context = domainInfo.isTenantDomain ? 'tenant' : 'platform';
    const tenantDomain = domainInfo.isTenantDomain ? domainInfo.fullHost : undefined;
    trySsoExchange(context, tenantDomain).finally(() => {
      setSsoChecked(true);
      // The apex merchant session is hydrated once and never refreshed, so a
      // profile photo changed in the dashboard (a separate origin) left the
      // marketing header showing a stale avatar. Pull the current user in the
      // background so the header reflects it. No-op unless a merchant_owner
      // session exists; failures are swallowed and never block the app.
      if (context === 'platform') void refreshPlatformAuthUser();
    });
  }, []);

  if (!ssoChecked) {
    return <SplashLoader />;
  }

  // ── Tenant subdomain: only login + dashboard, everything else → /login ──
  if (domainInfo.isTenantDomain) {
    return (
      <Router>
        <ScrollToTop />
        <GlobalSentenceCaseManager />
        <MapModalProvider>
        <div className="app-sentence-case min-h-screen bg-white text-slate-900 overflow-x-hidden">
          <Routes>
            <Route path="/" element={<TenantPortalHomeView />} />
            {/* OAuth consent for AI assistants (MCP) — merchants usually
                approve from their own subdomain where they're signed in. */}
            <Route path="/mcp/authorize" element={<McpAuthorizePage />} />
            {/* Team invitation links land here. Deliberately NOT wrapped in
                AuthRedirectGuard: someone already signed in to another
                workspace still has to be able to accept this one. */}
            <Route path="/invite/:token" element={<TeamInvitePage />} />
            <Route path="/login" element={
              <AuthRedirectGuard>
                <MerchantLoginPage tenantDomain={domainInfo.fullHost} />
              </AuthRedirectGuard>
            } />
            <Route path="/customer/login" element={
              <AuthRedirectGuard>
                <TenantLoginPage tenantDomain={domainInfo.fullHost} role="customer" />
              </AuthRedirectGuard>
            } />
            <Route path="/customer/register" element={
              <AuthRedirectGuard>
                <TenantSignupPage tenantDomain={domainInfo.fullHost} role="customer" />
              </AuthRedirectGuard>
            } />
            <Route path="/driver/login" element={
              <AuthRedirectGuard>
                <TenantLoginPage tenantDomain={domainInfo.fullHost} role="driver" />
              </AuthRedirectGuard>
            } />
            <Route path="/driver/register" element={
              <AuthRedirectGuard>
                <TenantSignupPage tenantDomain={domainInfo.fullHost} role="driver" />
              </AuthRedirectGuard>
            } />
            <Route path="/forgot-password" element={<ForgotPasswordView tenantDomain={domainInfo.fullHost} />} />
            <Route path="/reset-password" element={<ResetPasswordView tenantDomain={domainInfo.fullHost} />} />
            <Route path="/verify-email" element={<VerifyEmailView tenantDomain={domainInfo.fullHost} />} />

            {/* Public tokenized tracking — no login required. */}
            <Route path="/track/:token" element={<PublicTrackView />} />
            {/* Public lookup form — customer types order # + phone/email
                and is redirected to /track/:token once verified. */}
            <Route path="/track" element={<TrackOrderView />} />

            {/* Merchant dashboard — gated to merchant actors. A logged-in
                customer or driver hitting `/dashboard/*` is silently
                bounced to their own portal by ActorGuard. */}
            <Route element={<ActorGuard allowedActors={['tenant_merchant', 'merchant_owner']} loginPath="/login" />}>
              {/* Printable subscription invoice — outside the dashboard shell
                  so Print / Save as PDF gets the document alone. */}
              <Route path="/billing/invoice/:id" element={<PlatformInvoiceView audience="merchant" />} />
              {/* The pricing step — where a merchant without a running trial
                  or paid plan is held. Outside the gate below, which sends
                  every other dashboard route here while locked. */}
              <Route path="/dashboard/subscribe" element={<SubscribeView />} />
              <Route element={<SubscriptionGate />}>
              <Route path="/dashboard" element={<ActiveBranchProvider><DashboardLayout /></ActiveBranchProvider>}>
                <Route index element={<DashboardHome />} />
                <Route path="orders" element={<OrdersView />} />
                <Route path="orders/trash" element={<OrdersView />} />
                <Route path="orders/:id" element={<OrderDetailPage />} />
                <Route path="deliveries" element={<DeliveriesView />} />
                <Route path="drivers" element={<DriversView />} />
                <Route path="drivers/trash" element={<DriversView />} />
                <Route path="drivers/:id" element={<DriverDetailPage />} />
                <Route path="drivers/:id/edit" element={<DriverEditPage />} />
                <Route path="driver-payouts" element={<DriverPayoutsView />} />
                <Route path="driver-payouts/trash" element={<DriverPayoutsView />} />
                <Route path="customers" element={<CustomersView />} />
                <Route path="customers/trash" element={<CustomersView />} />
                <Route path="customers/:id" element={<CustomerDetailPage />} />
                <Route path="customers/:id/edit" element={<CustomerEditPage />} />
                <Route path="inventory" element={<InventoryView />} />
                <Route path="inventory/history" element={<StockHistoryView />} />
                <Route path="inventory/scan" element={<InventoryScanView />} />
                <Route path="inventory/trash" element={<InventoryView />} />
                <Route path="inventory/categories" element={<CategoriesView />} />
                <Route path="inventory/categories/trash" element={<CategoriesView />} />
                <Route path="inventory/attributes" element={<AttributesView />} />
                <Route path="inventory/attributes/trash" element={<AttributesView />} />
                <Route path="inventory/suppliers" element={<SuppliersView />} />
                <Route path="inventory/purchase-orders" element={<PurchaseOrdersView />} />
                <Route path="inventory/stocktakes" element={<StocktakesView />} />
                <Route path="inventory/low-stock" element={<LowStockView />} />
                <Route path="analytics" element={<AnalyticsView />} />
                <Route path="settings" element={<SettingsView />} />
                <Route path="payments" element={<PaymentsView />} />
                <Route path="notifications" element={<NotificationsView />} />
                <Route path="support" element={<SupportView />} />
                <Route path="print" element={<ScannerView />} />
                {/* Legacy /dashboard/labels bookmarks land on the new Print
                    workspace where labels + invoices live as tabs. */}
                <Route path="labels" element={<Navigate to="/dashboard/print" replace />} />
                <Route path="profile" element={<DashboardProfileView />} />
                <Route path="profile/activity" element={<DashboardActivityLogView />} />
                {/* Dashboard-scoped 404 — an unknown /dashboard/* deep-link
                    (e.g. /dashboard/inventory/create) renders the in-app
                    NotFoundView inside the layout instead of falling through
                    to the global catch-all, which would bounce to the login
                    portal at "/". */}
                <Route path="*" element={<NotFoundView />} />
              </Route>
              {/* The wizard lives outside the /dashboard layout but its
                  items step opens the inventory ProductFormDialog, whose
                  form hook reads the active branch — so it needs its own
                  ActiveBranchProvider. */}
              <Route path="/dashboard/orders/create-advanced" element={<RouteErrorBoundary><ActiveBranchProvider><AdvancedCreateOrderView /></ActiveBranchProvider></RouteErrorBoundary>} />
              <Route path="/dashboard/orders/:id/edit" element={<RouteErrorBoundary><ActiveBranchProvider><AdvancedCreateOrderView /></ActiveBranchProvider></RouteErrorBoundary>} />
              <Route path="/dashboard/deliveries/bulk-import" element={<RouteErrorBoundary><BulkImportView /></RouteErrorBoundary>} />
              </Route>
            </Route>

            {/* Driver module — gated to tenant_driver only. Split in two halves
                behind ONE onboarding provider (a single `/driver/me` fetch):
                the verification flow, which is all an unverified driver ever
                sees, and the full dashboard, which only opens once the
                merchant has verified them. Each gate redirects to the other
                half, so the two can never be open at the same time. */}
            <Route element={<ActorGuard allowedActors={['tenant_driver']} loginPath="/driver/login" />}>
              <Route element={<DriverOnboardingProvider><Outlet /></DriverOnboardingProvider>}>
                <Route element={<DriverOnboardingGate requires="incomplete" />}>
                  <Route path="/driver/verify" element={<DriverVerificationLayout />}>
                    <Route index element={<VerificationIndex />} />
                    <Route path="details" element={<DetailsStep />} />
                    <Route path="vehicle" element={<VehicleStep />} />
                    <Route path="payout" element={<PayoutStep />} />
                    <Route path="review" element={<ReviewStep />} />
                    <Route path="support" element={<DriverSupportView />} />
                    <Route path="*" element={<Navigate to="/driver/verify" replace />} />
                  </Route>
                </Route>

                <Route element={<DriverOnboardingGate requires="complete" />}>
                  <Route path="/driver/dashboard" element={<DriverDashboardLayout />}>
                    <Route index element={<DriverDashboardHome />} />
                    <Route path="deliveries" element={<DriverDeliveriesView />} />
                    <Route path="orders" element={<DriverOrdersView />} />
                    <Route path="dispatch" element={<DriverDispatchView />} />
                    <Route path="earnings" element={<DriverEarningsView />} />
                    <Route path="reviews" element={<DriverReviewsView />} />
                    <Route path="policy" element={<DriverPolicyView />} />
                    <Route path="referrals" element={<DriverReferralsView />} />
                    <Route path="support" element={<DriverSupportView />} />
                    <Route path="settings" element={<DriverSettingsView />} />
                    <Route path="activity" element={<DriverActivityLogView />} />
                    <Route path="notifications" element={<DriverNotificationsView />} />
                    <Route path="profile" element={<Navigate to="/driver/dashboard/settings?tab=profile" replace />} />
                    {/* The sidebar's Messages entry opens the dispatch inbox;
                        the plain address is what a driver types. */}
                    <Route path="messages" element={<Navigate to="/driver/dashboard/dispatch" replace />} />
                    {/* An unknown driver address stays inside the driver
                        layout. It used to fall through to the portal chooser
                        at "/" with no explanation. */}
                    <Route path="*" element={<NotFoundView />} />
                  </Route>
                </Route>
              </Route>
            </Route>

            {/* Customer dashboard — gated to tenant_customer only. */}
            <Route element={<ActorGuard allowedActors={['tenant_customer']} loginPath="/customer/login" />}>
              <Route path="/customer/dashboard" element={<CustomerDashboardLayout />}>
                <Route index element={<CustomerDashboardHome />} />
                <Route path="orders" element={<CustomerOrdersView />} />
                {/* Customer trash sub-view — same `CustomerOrdersView`
                    detects the URL via `location.pathname` and flips
                    its archived filter to 'only'. Defined before the
                    `:orderNumber` route so 'trash' isn't matched as
                    an order number. */}
                <Route path="orders/trash" element={<CustomerOrdersView />} />
                <Route path="orders/:orderNumber" element={<CustomerOrderDetailsView />} />
                {/* Driver profile — deep-linked from the driver shown on any of
                    the customer's orders (My orders cell, order detail, review
                    modal). Not in the sidebar. */}
                <Route path="drivers/:driverId" element={<CustomerDriverProfileView />} />
                {/* Addresses trash — same view, URL-driven like orders/trash.
                    CustomerAddressesView detects `/addresses/trash` and flips
                    its fetch to the soft-deleted set. */}
                <Route path="addresses" element={<CustomerAddressesView />} />
                <Route path="addresses/trash" element={<CustomerAddressesView />} />
                <Route path="profile" element={<CustomerProfileView />} />
                <Route path="wallet" element={<CustomerWalletView />} />
                <Route path="rewards" element={<CustomerRewardsView />} />
                {/* Order-tracking page removed — tracking now lives on the order
                    detail page. Redirect old links so bookmarks don't 404. */}
                <Route path="tracking" element={<Navigate to="/customer/dashboard/orders" replace />} />
                <Route path="support" element={<CustomerSupportView />} />
                <Route path="notifications" element={<CustomerNotificationsView />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
        </MapModalProvider>
      </Router>
    );
  }

  // ── Main platform domain: full landing site + merchant dashboard ──
  return (
    <Router>
      <ScrollToTop />
      <RevealManager />
      <GlobalSentenceCaseManager />
      <MapModalProvider>
      <div className="app-sentence-case min-h-screen bg-white text-slate-900 overflow-x-hidden">
        <Routes>
          {/* ── Landing Pages (with Header, Footer, AIChatBot) ── */}
          <Route element={<LandingLayout isScrolled={scrolled} currentLang={lang} />}>
            <Route path="/" element={<HomeView currentLang={lang} />} />
            <Route path="/pricing" element={<PricingView />} />
            <Route path="/pricing/compare" element={<PricingCompareView />} />
            <Route path="/partners" element={<PartnersView />} />
            <Route path="/integrations" element={<IntegrationsView />} />
            <Route path="/case-studies" element={<CaseStudiesView />} />
            <Route path="/learn/faq" element={<FAQView />} />
            <Route path="/help-center" element={<HelpCenterView />} />
            <Route path="/help-center/:slug" element={<HelpArticleView />} />
            <Route path="/api" element={<ApiView />} />
            <Route path="/developers/api" element={<ApiView />} />
            <Route path="/compliance" element={<ComplianceView />} />
            <Route path="/download-app" element={<DownloadAppView />} />
            <Route path="/features" element={<FeaturesView />} />
            <Route path="/features/:featureId" element={<FeatureDetailView />} />
            <Route path="/learn/blog" element={<BlogListView onNavigateBlog={(id) => window.location.assign(`/learn/blog/${id}`)} />} />
            <Route path="/learn/blog/:id" element={<BlogDetailWrapper />} />
            <Route path="/contact" element={<ContactView onBack={() => window.history.back()} />} />
            <Route path="/contact-sales" element={<ContactView onBack={() => window.history.back()} />} />
            <Route path="/terms" element={<TermsAndConditionsView onBack={() => window.history.back()} />} />
            <Route path="/privacy" element={<PrivacyPolicyView onBack={() => window.history.back()} />} />
            {/* Public account-deletion instructions. Google Play's Data safety
                section and Apple's account-deletion rule both require a URL
                anyone can open without installing the app or signing in — keep
                this outside every auth guard. */}
            <Route path="/delete-account" element={<DeleteAccountView />} />
            <Route path="/start-free" element={<Navigate to="/signup" replace />} />
            <Route path="/get-started" element={<Navigate to="/signup" replace />} />
            <Route path="/profile" element={<ProfileView />} />
            <Route path="/use-cases" element={<ServicesListView />} />
            <Route path="/services" element={<ServicesListView />} />
            <Route path="/use-cases/:serviceId" element={<ServiceDetailView currentLang={lang} />} />
            <Route path="/services/:serviceId" element={<ServiceDetailView currentLang={lang} />} />
          </Route>

          {/* Platform support — minimal chrome (logo-only bar, no footer),
              outside LandingLayout so both the "My tickets" page and the
              guest magic-link thread are distraction-free and full-width. */}
          <Route element={<SupportLayout />}>
            <Route path="/help-center/support" element={<HelpSupportView />} />
            <Route path="/help-center/support/t/:token" element={<GuestTicketView />} />
          </Route>

          {/* Public tokenized tracking — no login required. */}
          <Route path="/track/:token" element={<PublicTrackView />} />
          {/* Public lookup form — customer types order # + phone/email. */}
          <Route path="/track" element={<TrackOrderView />} />

          {/* OAuth consent for AI assistants (MCP). */}
          <Route path="/mcp/authorize" element={<McpAuthorizePage />} />

          {/* ── Auth Pages (no Header/Footer) ── */}
          <Route path="/login" element={
            <AuthRedirectGuard>
              <LoginView type="merchant" onSuccess={() => window.location.assign(platformPostLoginDestination())} />
            </AuthRedirectGuard>
          } />
          <Route path="/signup" element={
            <AuthRedirectGuard>
              <SignupView type="merchant" onSuccess={() => window.location.assign(platformPostLoginDestination())} />
            </AuthRedirectGuard>
          } />
          <Route path="/admin/login" element={
            <AuthRedirectGuard>
              <LoginView type="merchant" mode="admin" onSuccess={() => window.location.assign('/admin')} />
            </AuthRedirectGuard>
          } />
          <Route path="/forgot-password" element={<ForgotPasswordView />} />
          <Route path="/reset-password" element={<ResetPasswordView />} />
          <Route path="/verify-email" element={<VerifyEmailView />} />

          {/* ── Merchant Dashboard lives only on tenant subdomain; redirect if accessed here ── */}
          <Route path="/dashboard/*" element={<Navigate to="/profile" replace />} />
          {/* Admin — gated to platform_admin only. AdminLayout's own
              actor check is now redundant but kept as defence in depth. */}
          <Route element={<ActorGuard allowedActors={['platform_admin']} loginPath="/admin/login" />}>
            {/* Printable invoice, outside the console chrome. */}
            <Route path="/admin/invoice/:id" element={<PlatformInvoiceView audience="admin" />} />
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboardView />} />
              <Route path="merchants" element={<AdminMerchantsView />} />
              <Route path="payouts" element={<AdminPayoutsView />} />
              <Route path="map-providers" element={<AdminMapProvidersView />} />
              <Route path="integration-visibility" element={<AdminIntegrationVisibilityView />} />
              <Route path="delivery-pricing" element={<AdminDeliveryPricingView />} />
              <Route path="verification" element={<AdminVerificationView />} />
              <Route path="whitelabel" element={<AdminWhitelabelView />} />
              <Route path="help-center" element={<AdminHelpCenterView />} />
              <Route path="support-tickets" element={<AdminSupportTicketsView />} />
              <Route path="team" element={<AdminTeamView />} />
              <Route path="audit" element={<AdminAuditLogView />} />
              <Route path="analytics" element={<AdminAnalyticsView />} />
              <Route path="health" element={<AdminHealthView />} />
              <Route path="plans" element={<AdminPlansView />} />
              <Route path="subscriptions" element={<AdminSubscriptionsView />} />
              <Route path="plan-requests" element={<AdminPlanRequestsView />} />
              <Route path="invoices" element={<AdminInvoicesView />} />
              <Route path="coupons" element={<AdminCouponsView />} />
              <Route path="campaigns" element={<AdminCampaignsView />} />
              <Route path="revenue" element={<AdminRevenueView />} />
              <Route path="stripe-keys" element={<AdminStripeKeysView />} />
              <Route path="approvals" element={<AdminApprovalsView />} />
              <Route path="settings" element={<AdminPlatformSettingsView />} />
              <Route path="feature-flags" element={<AdminFeatureFlagsView />} />
              <Route path="releases" element={<AdminReleasesView />} />
              <Route path="notification-templates" element={<AdminNotificationTemplatesView />} />
              <Route path="escalations" element={<AdminEscalationsView />} />
              <Route path="blocklist" element={<AdminBlocklistView />} />
              <Route path="data-requests" element={<AdminDataRequestsView />} />
              <Route path="blog" element={<AdminBlogView />} />
              <Route path="legal" element={<AdminLegalView />} />
              <Route path="progress" element={<ProgressReportView />} />
            </Route>
          </Route>

          {/* ── 404 ── */}
          <Route path="*" element={<NotFoundView />} />
        </Routes>
      </div>
      </MapModalProvider>
    </Router>
  );
};

export default App;
