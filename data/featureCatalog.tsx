import React from 'react';

export interface FeatureStep {
  title: string;
  detail: string;
}

export interface FeatureCatalogItem {
  id: string;
  title: string;
  summary: string;
  tagline: string;
  overview: string;
  icon: React.ReactNode;
  outcomes: string[];
  capabilities: string[];
  workflow: FeatureStep[];
  integrations: string[];
  bestFor: string[];
}

export const featureCatalog: FeatureCatalogItem[] = [
  {
    id: 'automated-dispatch',
    title: 'Automated dispatch',
    summary: 'Auto-assign each order using availability, zone, and priority rules.',
    tagline: 'Assignment logic that runs in seconds, not minutes.',
    overview:
      'Automated dispatch removes manual assignment bottlenecks by continuously matching each order to the best available driver based on real-time workload, location, SLA targets, and service priorities.',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
        <path d="M3 7h18M5 11h14M7 15h10M9 19h6" />
        <circle cx="17" cy="7" r="2" />
      </svg>
    ),
    outcomes: ['Faster order-to-driver assignment', 'Lower manual dispatch effort', 'Better on-time consistency'],
    capabilities: [
      'Rule-based assignment by zone, capacity, and service type',
      'Fallback routing for overflow and missed acceptance windows',
      'Priority handling for VIP orders and time-critical deliveries',
      'Load balancing to prevent driver over-allocation',
      'Manual override when operations need intervention',
      'Assignment audit trail for supervisor review',
    ],
    workflow: [
      { title: 'Order enters queue', detail: 'Orders come in from your team, from customers ordering for themselves, or from a spreadsheet import, and join the dispatch queue.' },
      { title: 'Engine evaluates drivers', detail: 'The system compares ETA, workload, route impact, and driver status before selecting the best assignee.' },
      { title: 'Dispatch executes and monitors', detail: 'Assignment is confirmed instantly, then tracked for acceptance, pickup, and delivery milestones.' },
    ],
    integrations: ['Toast', 'Square', 'Shopify', 'Deliverect', 'Custom API'],
    bestFor: ['Restaurant groups', 'Retail hubs', 'Courier operations'],
  },
  {
    id: 'real-time-tracking',
    title: 'Real-time tracking',
    summary: 'Monitor deliveries live with map-based status and driver movement.',
    tagline: 'Shared visibility for ops teams and customers.',
    overview:
      'Real-time tracking gives dispatchers, store teams, and customers one reliable source of truth for delivery status, location, and ETA confidence across the full order lifecycle.',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
        <path d="M12 21s7-4.35 7-10a7 7 0 10-14 0c0 5.65 7 10 7 10z" />
        <circle cx="12" cy="11" r="2.5" />
      </svg>
    ),
    outcomes: ['Fewer "where is my order" calls', 'Clear ETA communication', 'Higher customer trust'],
    capabilities: [
      'Live map with pickup, in-transit, and dropoff progress',
      'Dynamic ETAs updated from traffic and route movement',
      'Internal operations board and customer-facing tracking links',
      'Driver status changes with timestamp history',
      'Geo-event triggers for arrivals and delays',
      'Order timeline visibility for support teams',
    ],
    workflow: [
      { title: 'Tracking link generated', detail: 'Customers receive a branded tracking page as soon as dispatch confirms assignment.' },
      { title: 'Live movement updates', detail: 'Location and ETA refresh continuously during pickup and route progression.' },
      { title: 'Final delivery confirmation', detail: 'Dropoff status and proof data are published immediately after completion.' },
    ],
    integrations: ['SMS gateway', 'Email notifications', 'Customer portal', 'Webhook events'],
    bestFor: ['High-frequency dispatch teams', 'Multi-location brands', 'Customer support operations'],
  },
  {
    id: 'route-optimization',
    title: 'Route optimization',
    summary: 'Sequence stops intelligently to shorten delivery windows.',
    tagline: 'Smarter routes, lower mileage, stronger SLA performance.',
    overview:
      'Route optimization builds efficient single- and multi-stop plans using distance, traffic, priorities, and timing constraints to reduce travel waste and improve predictability.',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
        <path d="M4 17a2 2 0 114 0 2 2 0 01-4 0zM16 7a2 2 0 114 0 2 2 0 01-4 0z" />
        <path d="M8 17h3a4 4 0 004-4V9" />
        <path d="M11 15l2 2 3-3" />
      </svg>
    ),
    outcomes: ['Lower route mileage', 'Improved on-time rates', 'Higher driver productivity'],
    capabilities: [
      'Multi-stop sequence optimization based on stop priority',
      'Traffic-aware ETA projections and route adjustments',
      'Time-window constraints for scheduled deliveries',
      'Batch planning for same-zone orders',
      'Driver capacity and vehicle constraints',
      'Re-optimization when delays or changes occur',
    ],
    workflow: [
      { title: 'Orders grouped', detail: 'Compatible orders are clustered by time, zone, and service constraints.' },
      { title: 'Best sequence generated', detail: 'The engine computes the fastest viable order of stops for each driver route.' },
      { title: 'Route monitored and updated', detail: 'Plans adapt when traffic shifts, orders change, or exceptions occur.' },
    ],
    integrations: ['Google Maps', 'Mapbox', 'Custom distance matrix APIs'],
    bestFor: ['Courier fleets', 'Batch delivery teams', 'Retail same-day logistics'],
  },
  {
    id: 'driver-app',
    title: 'Driver app',
    summary: 'Equip drivers with mobile workflow, navigation, and delivery updates.',
    tagline: 'Everything drivers need in one streamlined mobile interface.',
    overview:
      'Driver app unifies assignment intake, navigation, proof capture, and task communication to improve execution consistency while reducing back-and-forth with dispatch.',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
        <rect x="7" y="2" width="10" height="20" rx="2" />
        <path d="M11 18h2" />
      </svg>
    ),
    outcomes: ['Faster driver onboarding', 'Cleaner delivery execution', 'Higher completion reliability'],
    capabilities: [
      'Push assignments with acceptance controls',
      'Turn-by-turn navigation with stop context',
      'Pickup and dropoff checklist steps',
      'Proof capture: photo, signature, notes, and timestamp',
      'In-app issue reporting for failed deliveries',
      'Status sync back to dispatch in real time',
    ],
    workflow: [
      { title: 'Driver receives assignment', detail: 'Order details, customer notes, and priority indicators appear instantly.' },
      { title: 'Task execution guided', detail: 'Pickup, transit, and dropoff states progress through clear action prompts.' },
      { title: 'Completion proof captured', detail: 'Required confirmation data is submitted before the order is closed.' },
    ],
    integrations: ['Driver identity systems', 'Route engines', 'Dispatch console'],
    bestFor: ['Independent driver networks', 'In-house fleets', 'Franchise operations'],
  },
  {
    id: 'customer-tracking',
    title: 'Customer tracking',
    summary: 'Share branded tracking links for accurate arrival visibility.',
    tagline: 'A branded post-checkout experience from dispatch to doorstep.',
    overview:
      'Customer tracking provides branded, mobile-first tracking pages with live status, ETA updates, and delivery confirmation so customers stay informed without contacting support.',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 20a8 8 0 0116 0" />
      </svg>
    ),
    outcomes: ['Lower customer anxiety', 'Higher transparency', 'Stronger brand consistency'],
    capabilities: [
      'Branded tracking page with logo and service styling',
      'Live order status with map and ETA changes',
      'Customer instructions and dropoff details',
      'Confirmation state with proof snippet',
      'Localized messaging support',
      'Optional feedback prompt post-delivery',
    ],
    workflow: [
      { title: 'Link delivered to customer', detail: 'Tracking URL is shared via SMS or email after assignment.' },
      { title: 'Status updates rendered live', detail: 'Page reflects pickup, in-transit, and arrival milestones with no refresh needed.' },
      { title: 'Delivery closed with context', detail: 'Completion screen confirms dropoff and optional customer follow-up actions.' },
    ],
    integrations: ['SMS providers', 'Email tools', 'CRM', 'Review collection flows'],
    bestFor: ['Consumer delivery brands', 'Retail checkout flows', 'Support-heavy operations'],
  },
  {
    id: 'sms-email-updates',
    title: 'SMS & email updates',
    summary: 'Trigger automated notifications for each delivery milestone.',
    tagline: 'Proactive communication at every important step.',
    overview:
      'SMS & email updates automate customer messaging from assignment through completion, ensuring important delivery changes are communicated immediately and consistently.',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
        <path d="M4 6h16v12H4z" />
        <path d="M4 8l8 6 8-6" />
        <path d="M7 4v4M17 4v4" />
      </svg>
    ),
    outcomes: ['Fewer inbound support requests', 'Higher completion success', 'Consistent communication standards'],
    capabilities: [
      'Event-based templates for assignment, delay, and completion',
      'Dynamic variables for ETA, driver, and order references',
      'Localized and channel-specific message variants',
      'Retry logic and fallback channel support',
      'Opt-in and preference management controls',
      'Delivery and open tracking analytics',
    ],
    workflow: [
      { title: 'Template mapped to event', detail: 'Each operational milestone triggers a predefined customer update.' },
      { title: 'Message personalized in real time', detail: 'Order-specific details are injected before send.' },
      { title: 'Delivery status monitored', detail: 'Failures, retries, and confirmations are logged for visibility.' },
    ],
    integrations: ['WhatsApp', 'Telegram', 'SendGrid', 'Mailgun'],
    bestFor: ['High-volume merchants', 'Scheduled delivery teams', 'SLA-focused operations'],
  },
  {
    id: 'proof-of-delivery',
    title: 'Proof of delivery',
    summary: 'Capture signature, photo, and timestamp at dropoff.',
    tagline: 'Verifiable delivery evidence, captured at the source.',
    overview:
      'Proof of delivery standardizes confirmation data collection so every completed order includes traceable evidence for compliance, billing, and dispute resolution.',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
        <path d="M14 2v6h6" />
        <path d="M8 14l2 2 4-4" />
      </svg>
    ),
    outcomes: ['Faster dispute resolution', 'Cleaner handoff records', 'Improved compliance confidence'],
    capabilities: [
      'Configurable signature and photo requirements',
      'Automatic geotag and timestamp capture',
      'Delivery notes and exception reason logging',
      'Secure storage and retrieval in order timeline',
      'Role-based access controls for sensitive records',
      'Export-ready audit documentation',
    ],
    workflow: [
      { title: 'Proof requirements enforced', detail: 'Driver app blocks completion until mandatory evidence is submitted.' },
      { title: 'Data validated on submit', detail: 'Location, time, and media attachment rules are checked instantly.' },
      { title: 'Record attached to order', detail: 'Proof package is linked to the final delivery state for support and finance teams.' },
    ],
    integrations: ['Support CRM', 'Billing systems', 'Dispute management tools'],
    bestFor: ['Regulated deliveries', 'High-value orders', 'Multi-party fulfillment chains'],
  },
  {
    id: 'ai-insights',
    title: 'AI insights',
    summary: 'Surface performance trends and actions to improve outcomes.',
    tagline: 'Operational intelligence that points to next best actions.',
    overview:
      'AI insights analyzes dispatch, route, and delivery performance patterns to highlight bottlenecks, forecast risks, and recommend practical operational actions for teams.',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
        <path d="M12 3l2.1 4.26L19 8l-3.5 3.41L16.3 16 12 13.77 7.7 16l.8-4.59L5 8l4.9-.74L12 3z" />
      </svg>
    ),
    outcomes: ['Earlier risk detection', 'Higher performance consistency', 'Data-backed decisions'],
    capabilities: [
      'Performance trend analysis by location and shift',
      'Delay pattern detection with root-cause signals',
      'KPI anomaly alerts for operations managers',
      'Action recommendations for routing and staffing',
      'Comparative benchmarking between teams',
      'Executive-ready summary reporting',
    ],
    workflow: [
      { title: 'Operational data collected', detail: 'Dispatch, driver, and delivery events feed a unified analytics model.' },
      { title: 'Signals and anomalies scored', detail: 'AI detects changes versus baseline service performance.' },
      { title: 'Actions suggested to team', detail: 'Managers receive prioritized recommendations to improve outcomes.' },
    ],
    integrations: ['BI dashboards', 'Webhook events', 'CSV export', 'Internal reporting'],
    bestFor: ['Regional operations leaders', 'Franchise reporting teams', 'Data-driven dispatch teams'],
  },
  {
    id: 'refund-management',
    title: 'Refund management',
    summary: 'Track exceptions and support refund/dispute operations.',
    tagline: 'Structured exception handling from incident to resolution.',
    overview:
      'Refund management centralizes delivery exceptions, customer claims, and investigation evidence so finance and support teams can resolve issues faster and consistently.',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
        <path d="M17 9V7a5 5 0 00-10 0v2" />
        <rect x="4" y="9" width="16" height="11" rx="2" />
        <path d="M8 14h8M8 17h5" />
      </svg>
    ),
    outcomes: ['Faster case closure', 'Lower refund leakage', 'Better policy compliance'],
    capabilities: [
      'Centralized exception case queue',
      'Evidence attachment from delivery timeline and proof data',
      'Policy-based refund recommendation rules',
      'Case status tracking across support and finance',
      'Approval workflows with role permissions',
      'Resolution reporting by reason code and location',
    ],
    workflow: [
      { title: 'Issue reported and categorized', detail: 'Support tags the case type and links the affected order record.' },
      { title: 'Evidence reviewed', detail: 'Timeline, proof, and communications are evaluated against policy criteria.' },
      { title: 'Resolution executed', detail: 'Refund, partial credit, or denial outcome is logged and communicated.' },
    ],
    integrations: ['Support desk', 'Payment processors', 'Finance systems', 'Case management tools'],
    bestFor: ['Support operations', 'Finance teams', 'Large multi-location brands'],
  },
];

export const featureCatalogById: Record<string, FeatureCatalogItem> = featureCatalog.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<string, FeatureCatalogItem>,
);
