import React from 'react';
import SEO from '../../components/common/SEO';
import Hero from '../../components/landing/Hero';
import ValuePropsSection from '../../components/landing/ValuePropsSection';
import DeliveryFeaturesSection from '../../components/landing/DeliveryFeaturesSection';
import MidCTASection from '../../components/landing/MidCTASection';
import IntegrationsSection from '../../components/landing/IntegrationsSection';
import SupportSection from '../../components/landing/SupportSection';
import FAQSection from '../../components/landing/FAQSection';
import PricingOffersBanner from '../../components/landing/PricingOffersBanner';
import { usePublishedPricing } from '../../components/landing/useMarketingContent';
import { Language } from '../../types';

interface HomeViewProps {
  currentLang: Language;
}

const HomeView: React.FC<HomeViewProps> = ({ currentLang }) => {
  const { offers } = usePublishedPricing();
  const navigate = (path: string) => {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    window.location.assign(normalizedPath);
  };

  return (
    <>
      <SEO
        title="Routeit | smart delivery operations platform"
        description="Coordinate dispatch, drivers, and customer communication from a single operational hub. Real-time delivery management for restaurants, retail, e-commerce, and couriers."
        keywords="delivery management, route optimization, dispatch software, driver tracking, last mile delivery, food delivery, restaurant delivery, courier service, logistics platform, real-time tracking"
      />
      <Hero currentLang={currentLang} onNavigate={navigate} />
      {/* The running offer, where a visitor first lands — not only on the
          pricing page. The banner is API-driven and renders nothing while
          no auto-applied offer is running, so the home page carries an
          offer only while there is one to claim. */}
      <section className="bg-white px-4 pt-10 sm:px-6 lg:px-8">
        <PricingOffersBanner offers={offers} />
      </section>
      <ValuePropsSection onNavigate={navigate} />
      <DeliveryFeaturesSection />
      <MidCTASection onNavigate={navigate} />
      <IntegrationsSection />
      <SupportSection />
      <FAQSection onNavigate={navigate} />
    </>
  );
};

export default HomeView;
