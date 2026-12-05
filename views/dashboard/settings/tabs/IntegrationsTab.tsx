import React from 'react';
import type { MapProviderSlug } from '../../../../components/common/MapContainer';
import { setMerchantMapProvider } from '../../../../services/mapProviderStore';
import { INTEGRATION_SWITCH_BY_SLUG, integrationFieldsBySlug, integrationHelpBySlug, MAP_PROVIDERS, MAP_PROVIDER_SWITCH_BY_SLUG } from '../constants';
import { useIntegrationVisibility } from '../../../../utils/useIntegrationVisibility';
import { useIntegrationsTab } from '../hooks/useIntegrationsTab';
import { usePlatformGoogleMapsStatus } from '../hooks/usePlatformGoogleMapsStatus';
import IntegrationCard from '../components/IntegrationCard';
import McpIntegrationCard from '../components/McpIntegrationCard';
import NotificationDestinationsPanel from '../components/NotificationDestinationsPanel';
import WebhooksPanel from '../components/WebhooksPanel';

/** Friendly one-line description per integration slug, shown under the name. */
const integrationDescriptionBySlug: Record<string, string> = {
  stripe: 'Take card payments from your customers at checkout. The money goes straight to your Stripe account.',
  sendgrid: 'Transactional email delivery',
  shopify: 'E-commerce storefront sync',
  woocommerce: 'WooCommerce storefront sync',
  zapier: 'Automation and webhooks',
  google_analytics: 'Web analytics and tracking',
};

/** Humanize an unknown slug, e.g. "google_analytics" -> "Google analytics". */
const humanizeSlug = (slug: string): string => {
  const spaced = slug.replace(/[_-]+/g, ' ').trim();
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : slug;
};

interface Props {
  /** Selected map provider, from the shared business profile in the shell. */
  mapProvider: MapProviderSlug;
  /** Persist the merchant's map-provider choice into the shared settings. */
  onMapProviderChange: (provider: MapProviderSlug) => void;
}

/**
 * Merchant Settings -> Integrations. A grid of collapsed "connect" cards
 * (progressive disclosure — credentials appear only on expand), the WhatsApp /
 * Telegram messaging-channel connections, and the map-provider selector. The
 * connection cards + channels own their own state (`useIntegrationsTab` /
 * `NotificationDestinationsPanel`); the map-provider section reads the
 * cross-cutting `settings.mapProvider` from the shell via props.
 */
export const IntegrationsTab: React.FC<Props> = ({ mapProvider, onMapProviderChange }) => {
  const {
    integrationsLoading,
    integrationsError,
    integrationRows,
    integrationDrafts,
    integrationSavingSlug,
    setIntegrationEnabled,
    setIntegrationConfigField,
    handleSaveIntegration,
    handleDisconnectIntegration,
    toast,
    postToast,
  } = useIntegrationsTab();
  const [mapSaving, setMapSaving] = React.useState(false);
  // Cards and map providers that do not work yet stay hidden until the
  // platform switches them on (admin console -> Integration visibility).
  const { isVisible } = useIntegrationVisibility();
  const visibleRows = integrationRows.filter((row) => {
    const key = INTEGRATION_SWITCH_BY_SLUG[row.slug];
    return !key || isVisible(key);
  });
  const visibleMapProviders = MAP_PROVIDERS.filter((provider) => {
    const key = MAP_PROVIDER_SWITCH_BY_SLUG[provider.slug];
    return !key || isVisible(key);
  });
  // false = the platform has no Google Maps key, so the mobile apps cannot
  // follow a Google Maps choice made here. null = unknown, say nothing.
  const platformGoogleMapsOn = usePlatformGoogleMapsStatus();
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());

  const toggleExpand = (slug: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  };

  return (
    <div className="space-y-8">
      {toast && (
        <div className={`rounded-lg border px-4 py-3 text-[12px] font-medium ${
          toast.kind === 'error'
            ? 'border-red-100 bg-red-50 text-red-700'
            : 'border-emerald-100 bg-emerald-50 text-emerald-700'
        }`}>{toast.text}</div>
      )}

      {/* Connected services. Left out entirely when every card is hidden, so
          no empty heading remains. */}
      {(visibleRows.length > 0 || integrationsLoading || integrationsError) && (
      <div>
        <div className="mb-4">
          <h3 className="text-[13px] font-semibold text-gray-900">Connected services</h3>
          <p className="text-[11px] text-gray-500 mt-0.5">Click a service to connect it. Your keys stay hidden until you open it.</p>
        </div>

        {integrationsLoading && (
          <div className="mb-4 rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-[12px] font-medium text-blue-700">
            Loading integrations...
          </div>
        )}
        {integrationsError && (
          <div className="mb-4 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-[12px] font-medium text-red-700">
            {integrationsError}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleRows.map((integration) => {
            const draft = integrationDrafts[integration.slug] || { enabled: false, config: {} };
            return (
              <IntegrationCard
                key={integration.slug}
                slug={integration.slug}
                name={integration.name}
                description={integrationDescriptionBySlug[integration.slug] || humanizeSlug(integration.slug)}
                enabled={draft.enabled}
                config={draft.config}
                fields={integrationFieldsBySlug[integration.slug] || []}
                lastSyncedAt={integration.last_synced_at}
                isSaving={integrationSavingSlug === integration.slug}
                expanded={expanded.has(integration.slug)}
                onToggleExpand={() => toggleExpand(integration.slug)}
                onEnabledChange={(v) => setIntegrationEnabled(integration.slug, v)}
                onConfigChange={(field, value) => setIntegrationConfigField(integration.slug, field, value)}
                onSave={() => handleSaveIntegration(integration.slug)}
                help={integrationHelpBySlug[integration.slug]}
                hasSavedDetails={Object.values(integration.config || {}).some((value) => Boolean(value))}
                onDisconnect={() => handleDisconnectIntegration(integration.slug)}
              />
            );
          })}
        </div>
      </div>
      )}

      {/* AI assistants — the merchant's MCP server connection */}
      <div>
        <div className="mb-4">
          <h3 className="text-[13px] font-semibold text-gray-900">AI assistants</h3>
          <p className="text-[11px] text-gray-500 mt-0.5">Give Claude, ChatGPT or any MCP client secure access to your business data</p>
        </div>
        <McpIntegrationCard />
      </div>

      {/* Messaging channels — WhatsApp / Telegram receive destinations */}
      <NotificationDestinationsPanel />

      {/* Outbound webhooks — order events posted to the merchant's systems.
          Distinct from the inbound webhooks above: these are endpoints we
          call, not endpoints other services call. Reports through this tab's
          toast strip so notices stack in one place. */}
      <WebhooksPanel postToast={postToast} />

      {/* Map provider */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 6.75V15m6-6v8.25m.503 3.498l4.875-2.437c.381-.19.622-.58.622-1.006V4.82c0-.836-.88-1.38-1.628-1.006l-3.869 1.934c-.317.159-.69.159-1.006 0L9.503 3.252a1.125 1.125 0 00-1.006 0L3.622 5.689C3.24 5.88 3 6.27 3 6.695V19.18c0 .836.88 1.38 1.628 1.006l3.869-1.934c.317-.159.69-.159 1.006 0l4.994 2.497c.317.158.69.158 1.006 0z" />
            </svg>
            <h4 className="text-sm font-semibold text-gray-900">Map provider</h4>
          </div>
          <p className="text-xs text-gray-500 mt-0.5">Choose which map service to use for delivery tracking, driver locations, and route display</p>
        </div>
        <div className="p-6 space-y-4">
          <div role="radiogroup" aria-label="Map provider" className="space-y-4">
          {visibleMapProviders.map((provider) => {
            // Mapbox / HERE / Baidu have no MapContainer renderer yet, so they
            // stay non-selectable (the "Not available" treatment) — only the
            // two providers with a live renderer can be chosen.
            // Google Maps is also off-limits while the platform has no Google
            // key switched on (status false) — selecting it would save a choice
            // the maps cannot honor.
            const googleOff = provider.slug === 'google_maps' && platformGoogleMapsOn === false;
            const isAvailable = ['google_maps', 'openstreetmap'].includes(provider.slug) && !googleOff;
            const isSelected = mapProvider === provider.slug;
            const selectProvider = () => { if (isAvailable) onMapProviderChange(provider.slug as MapProviderSlug); };
            return (
              <div
                key={provider.slug}
                role="radio"
                aria-checked={isSelected}
                aria-disabled={!isAvailable || undefined}
                aria-label={provider.name}
                tabIndex={isAvailable ? 0 : -1}
                onClick={selectProvider}
                onKeyDown={(e) => {
                  if (isAvailable && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    selectProvider();
                  }
                }}
                className={`relative rounded-xl border p-4 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2548AB]/40 ${
                  !isAvailable
                    ? 'border-dashed border-gray-200 opacity-50 cursor-not-allowed'
                    : isSelected
                      ? 'border-[#2548AB] bg-blue-50/40 ring-1 ring-[#2548AB]/20 cursor-pointer'
                      : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50/50 cursor-pointer'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`flex h-9 w-9 items-center justify-center rounded-lg bg-linear-to-br ${provider.gradient} text-white text-[10px] font-bold shadow-sm`}>
                    {provider.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-[13px] font-semibold text-gray-900">{provider.name}</p>
                      {!isAvailable && (
                        <span className="text-[10px] font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full border border-gray-200">Not available</span>
                      )}
                      {isSelected && (
                        <span className="text-[10px] font-medium text-[#2548AB] bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">Active</span>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-500 mt-0.5">{provider.rec}</p>
                    {provider.slug === 'google_maps' && platformGoogleMapsOn === false && (
                      <p className="text-[11px] text-amber-700 mt-1.5 leading-relaxed" role="note">
                        <span>Google Maps is not switched on for this platform yet, so it can't be selected.</span>{' '}
                        <span>Maps keep showing OpenStreetMap until it is.</span>{' '}
                        <span>Contact Routeit support to turn it on.</span>
                      </p>
                    )}
                  </div>
                  {isAvailable && (
                    <div className={`flex h-5 w-5 items-center justify-center rounded-full border-2 flex-shrink-0 transition-colors ${
                      isSelected ? 'border-[#2548AB] bg-[#2548AB]' : 'border-gray-300'
                    }`}>
                      {isSelected && (
                        <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          </div>

          <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 mt-2">
            <p className="text-[11px] text-amber-700 leading-relaxed">
              <span className="font-semibold">Tip:</span> Routeit currently renders maps with OpenStreetMap and Google Maps. More providers are coming soon.
            </p>
          </div>

          <div className="flex justify-end pt-2">
            <button
              onClick={async () => {
                setMapSaving(true);
                try {
                  await setMerchantMapProvider(mapProvider);
                  postToast('Map provider saved');
                } catch (err) {
                  postToast(err instanceof Error ? err.message : 'Failed to save map provider', 'error');
                } finally {
                  setMapSaving(false);
                }
              }}
              disabled={mapSaving}
              className="px-5 py-2.5 bg-[#2548AB] text-white text-xs font-medium rounded-lg hover:bg-[#1a3278] transition-colors shadow-sm disabled:opacity-50"
            >
              {mapSaving ? 'Saving…' : 'Save map settings'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
