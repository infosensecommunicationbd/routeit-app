import React from 'react';
import { Outlet } from 'react-router-dom';
import Header from '../components/landing/Header';
import Footer from '../components/landing/Footer';
import { lazyPage } from '../components/common/lazyPage';
import { Language } from '../types';

// The assistant pulls in the Gemini client (about 260 kB) and is not needed to
// read the page, so it loads after the page is already on screen.
const AIChatBot = lazyPage(() => import('../components/landing/AIChatBot'), { fallback: null, quiet: true });

interface LandingLayoutProps {
  isScrolled: boolean;
  currentLang: Language;
}

const LandingLayout: React.FC<LandingLayoutProps> = ({ isScrolled, currentLang }) => (
  <>
    <Header isScrolled={isScrolled} />
    <main>
      <Outlet />
    </main>
    <Footer currentLang={currentLang} />
    <AIChatBot currentLang={currentLang} />
  </>
);

export default LandingLayout;
