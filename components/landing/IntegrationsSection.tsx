import React from 'react';
import { Link } from 'react-router-dom';
import { Container, Section } from '../common/SharedUI';
import { translations } from '../../translations';
import { BUILT_IN_CONNECTIONS, DIRECTORY_SWITCH } from '../../data/publicIntegrations';
import { useIntegrationVisibility } from '../../utils/useIntegrationVisibility';

// Named third-party services with no code behind them yet: shown only while
// the "public integrations directory" switch is on. Kept here so turning it on
// brings them back unchanged.
const integrations = [
  'Oracle', 'Cleantie', 'Deliverect', 'Wix', 'Slice',
  'DoorDash', 'Flipdish', 'Zuppler', 'Square', 'GrubHub',
  'Lyft', 'Lightspeed', 'Toast', 'Shopify', 'Squarespace',
];

const IntegrationsSection: React.FC = () => {
  const directoryOn = useIntegrationVisibility().isVisible(DIRECTORY_SWITCH);
  const built = translations.en.builtInConnections;
  const names = directoryOn ? integrations : BUILT_IN_CONNECTIONS.map((c) => c.name);

  return (
    <Section>
      <Container>
        <div className="lg:flex items-start gap-16">
          <div className="lg:w-2/5 mb-10 lg:mb-0">
            <span className="text-sm font-bold text-[#00C966] uppercase tracking-widest mb-3 block">{directoryOn ? 'Routeit integrations' : built.eyebrow}</span>
            <h3 className="text-3xl lg:text-4xl font-bold text-slate-900 mb-6 font-['Space_Grotesk'] tracking-tight">
              {directoryOn ? 'Connect every system behind your delivery workflow' : built.homeTitle}
            </h3>
            <p className="text-slate-500 font-medium leading-relaxed mb-6">
              {directoryOn
                ? 'Plug Routeit into POS, ecommerce, and external courier networks so your team can operate from one reliable control layer.'
                : built.homeDesc}
            </p>
            <Link to="/integrations" className="btn-ui btn-ui-md px-6 bg-white border border-slate-200 text-slate-800 rounded-[15px] font-bold hover:border-[#00B7D1] hover:text-[#00B7D1] transition-all active:scale-95">
              Learn more
            </Link>
          </div>

          <div className="lg:w-3/5">
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-4">
              {names.map((name) => (
                <div
                  key={name}
                  className="group flex items-center justify-center h-20 bg-white rounded-[15px] border border-slate-100 shadow-sm hover:shadow-md hover:border-[#00B7D1]/30 transition-all"
                >
                  <span className="text-sm font-bold text-slate-400 group-hover:text-slate-600 transition-colors">{name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Container>
    </Section>
  );
};

export default IntegrationsSection;
