import React from 'react';
import { Link, useParams } from 'react-router-dom';
import SEO from '../../components/common/SEO';
import { featureCatalogById } from '../../data/featureCatalog';
import { DIRECTORY_SWITCH, listedIntegrationNames } from '../../data/publicIntegrations';
import { translations } from '../../translations';
import { useIntegrationVisibility } from '../../utils/useIntegrationVisibility';

const FeatureDetailView: React.FC = () => {
  const { featureId = '' } = useParams<{ featureId: string }>();
  const feature = featureCatalogById[featureId];
  const directoryOn = useIntegrationVisibility().isVisible(DIRECTORY_SWITCH);
  // Named services without code behind them are listed only with the
  // directory on; with it off just the real ones remain (possibly none).
  const integrationNames = feature ? listedIntegrationNames(feature.integrations, directoryOn) : [];
  const built = translations.en.builtInConnections;

  if (!feature) {
    return (
      <div className="pt-24 pb-20 min-h-screen bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="text-4xl font-bold text-slate-900 font-['Space_Grotesk']">Feature not found</h1>
          <p className="mt-4 text-slate-500 font-medium">The selected feature is not available in the current catalog.</p>
          <Link to="/features" className="btn-ui btn-ui-md mt-8 px-6 rounded-[15px] bg-brand-gradient text-white font-bold shadow-lg">
            View all features
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-24 pb-20 min-h-screen mesh-gradient">
      <SEO
        title={`${feature.title} | Routeit features`}
        description={`${feature.tagline} - ${feature.overview}`}
        keywords={`${feature.title}, delivery features, ${feature.bestFor.join(', ')}`}
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Link to="/features" className="mb-6 inline-flex items-center gap-2 rounded-[12px] border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600 transition hover:text-[#2548AB]">
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" /></svg>
          Back
        </Link>
        <section className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-8 mb-10">
          <div className="rounded-[24px] border border-slate-100 bg-white p-7 lg:p-9 shadow-sm">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[15px] border border-blue-100 bg-blue-50 text-[11px] font-black uppercase tracking-[0.14em] text-[#2548AB]">
              Feature detail
            </div>
            <h1 className="mt-5 text-5xl lg:text-6xl font-bold text-slate-900 tracking-tight font-['Space_Grotesk']">
              {feature.title}
            </h1>
            <p className="mt-4 text-2xl font-bold text-brand-gradient leading-tight font-['Space_Grotesk']">{feature.tagline}</p>
            <p className="mt-5 text-base text-slate-500 font-medium leading-relaxed">{feature.overview}</p>

            <div className="mt-6 flex flex-wrap gap-2">
              {feature.bestFor.map((item) => (
                <span key={item} className="px-3 py-1.5 rounded-[12px] bg-slate-100 border border-slate-200 text-xs font-bold text-slate-600 uppercase tracking-[0.12em]">
                  {item}
                </span>
              ))}
            </div>

            <div className="mt-8">
              <Link to="/contact-sales" className="btn-ui btn-ui-md px-7 rounded-[15px] bg-brand-gradient text-white font-bold shadow-lg">
                Talk to sales
              </Link>
            </div>
          </div>

          <div className="rounded-[24px] border border-slate-100 bg-white p-7 lg:p-9 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-11 h-11 bg-slate-50 text-slate-400 rounded-[12px] flex items-center justify-center">
                {feature.icon}
              </div>
              <p className="text-lg font-bold text-slate-900 font-['Space_Grotesk']">What it improves</p>
            </div>
            <div className="space-y-4">
              {feature.outcomes.map((outcome) => (
                <div key={outcome} className="rounded-[15px] border border-slate-100 bg-slate-50 p-4">
                  <p className="text-lg font-bold text-slate-900 leading-snug">{outcome}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-10">
          <div className="rounded-[24px] border border-slate-100 bg-white p-7 lg:p-9 shadow-sm">
            <h2 className="text-3xl font-bold text-slate-900 font-['Space_Grotesk'] tracking-tight">Core capabilities</h2>
            <p className="mt-3 text-slate-500 font-medium leading-relaxed">
              The module includes configurable controls your operations team can adapt by location, shift, and service type.
            </p>
            <ul className="mt-6 space-y-3">
              {feature.capabilities.map((capability) => (
                <li key={capability} className="flex items-start gap-3 text-slate-700">
                  <span className="mt-1 w-2 h-2 rounded-full bg-[#00B7D1] flex-shrink-0"></span>
                  <span className="font-medium leading-relaxed">{capability}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[24px] border border-slate-100 bg-white p-7 lg:p-9 shadow-sm">
            <h2 className="text-3xl font-bold text-slate-900 font-['Space_Grotesk'] tracking-tight">Operational workflow</h2>
            <p className="mt-3 text-slate-500 font-medium leading-relaxed">
              Routeit executes this feature in a clear, traceable sequence so teams stay aligned across dispatch, drivers, and support.
            </p>
            <div className="mt-6 space-y-4">
              {feature.workflow.map((step, index) => (
                <div key={step.title} className="rounded-[15px] border border-slate-100 bg-slate-50 p-4">
                  <p className="text-[11px] font-black uppercase tracking-[0.12em] text-[#2548AB]">Step {index + 1}</p>
                  <p className="mt-1 text-lg font-bold text-slate-900">{step.title}</p>
                  <p className="mt-1 text-sm text-slate-500 font-medium leading-relaxed">{step.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {integrationNames.length > 0 && (
        <section>
          <div className="rounded-[24px] border border-slate-100 bg-white p-7 lg:p-9 shadow-sm">
            <h2 className="text-2xl font-bold text-slate-900 font-['Space_Grotesk'] tracking-tight">
              {directoryOn ? 'Common integrations' : built.featureHeading}
            </h2>
            <p className="mt-3 text-slate-500 font-medium leading-relaxed">
              {directoryOn
                ? 'Connect this feature to your existing stack with prebuilt connectors and API workflows.'
                : built.featureIntro}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {integrationNames.map((integration) => (
                <span key={integration} className="px-3 py-1.5 rounded-[12px] border border-slate-200 bg-white text-xs font-bold text-slate-600 uppercase tracking-[0.1em]">
                  {integration}
                </span>
              ))}
            </div>
          </div>
        </section>
        )}
      </div>
    </div>
  );
};

export default FeatureDetailView;
