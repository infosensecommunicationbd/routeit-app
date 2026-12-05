import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from './Header';
import { Container } from '../common/SharedUI';
import { Language } from '../../types';
import { SUPPORT_EMAIL } from '../../data/supportContact';
import { LEGAL_COMPANY_NAME } from '../../views/landing/legal/legalCompany';
import SiteTranslateCredit from '../common/SiteTranslateCredit';

interface FooterProps {
  onShowCookies?: () => void;
  currentLang?: Language;
}

const socialLinks = [
  {
    name: 'Facebook',
    href: 'https://www.facebook.com/profile.php?id=61597208727096',
    icon: <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.84 3.44 8.87 8 9.8V15H8v-3h2V9.5C10 7.57 11.57 6 13.5 6H16v3h-2c-.55 0-1 .45-1 1V12h3l-.5 3H13v6.8c4.56-.93 8-4.96 8-9.8z" /></svg>,
  },
  {
    name: 'Instagram',
    href: 'https://www.instagram.com/routeit.live/',
    icon: <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 1.366.062 2.633.332 3.608 1.308.975.975 1.245 2.242 1.308 3.608.058 1.266.07 1.646.07 4.85s-.012 3.584-.07 4.85c-.063 1.366-.333 2.633-1.308 3.608-.975.975-2.242 1.245-3.608 1.308-1.266.058-1.646.07-4.85.07s-3.584-.012-4.85-.07c-1.366-.063-2.633-.333-3.608-1.308-.975-.975-1.245-2.242-1.308-3.608-.058-1.266-.07-1.646-.07-4.85s.012-3.584.07-4.85c.062-1.366.332-2.633 1.308-3.608.975-.975 2.242-1.245 3.608-1.308 1.266-.058 1.646-.07 4.85-.07zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" /></svg>,
  },
];

const Footer: React.FC<FooterProps> = () => {
  // The language menu lives in the header (components/common/SiteLanguageMenu);
  // the footer only carries Google's credit while a translation is on.
  return (
    <footer className="bg-slate-950 text-white pt-16 pb-8">
      <Container>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-10 mb-12">
          <div className="lg:col-span-1">
            <Link to="/" className="flex items-center mb-6 group">
              <Logo className="h-12 brightness-0 invert" />
            </Link>
            <div className="space-y-3">
              <a
                href={`${(import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '')}/app/releases/customer/download`}
                aria-label="Download for Android"
                className="flex items-center justify-center gap-2 w-full rounded-[12px] border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/10 transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M12 4v12m0 0l-4-4m4 4l4-4" /></svg>
                Download for Android
              </a>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] mb-5">Use cases</h4>
            <ul className="space-y-3 text-sm text-slate-400 font-medium">
              <li><Link to="/use-cases/ecommerce-retail" className="hover:text-white transition-colors">Ecommerce & retail</Link></li>
              <li><Link to="/use-cases/qcommerce-groceries" className="hover:text-white transition-colors">Qcommerce & groceries</Link></li>
              <li><Link to="/use-cases/courier" className="hover:text-white transition-colors">Courier</Link></li>
              <li><Link to="/use-cases/ride" className="hover:text-white transition-colors">Ride</Link></li>
              <li><Link to="/use-cases/healthcare-life-science" className="hover:text-white transition-colors">Healthcare & life science</Link></li>
              <li><Link to="/use-cases/industrial-transportation" className="hover:text-white transition-colors">Industrial transportation</Link></li>
              <li><Link to="/use-cases/route-optimization" className="hover:text-white transition-colors">Route optimization</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] mb-5">Product</h4>
            <ul className="space-y-3 text-sm text-slate-400 font-medium">
              <li><Link to="/pricing" className="hover:text-white transition-colors">Pricing</Link></li>
              <li><Link to="/partners" className="hover:text-white transition-colors">Partners</Link></li>
              <li><Link to="/integrations" className="hover:text-white transition-colors">Integrations</Link></li>
              <li><Link to="/api" className="hover:text-white transition-colors">API</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] mb-5">Learn</h4>
            <ul className="space-y-3 text-sm text-slate-400 font-medium">
              <li><Link to="/track" className="hover:text-white transition-colors">Track your order</Link></li>
              <li><Link to="/learn/blog" className="hover:text-white transition-colors">Blog</Link></li>
              <li><Link to="/case-studies" className="hover:text-white transition-colors">Example scenarios</Link></li>
              <li><Link to="/learn/faq" className="hover:text-white transition-colors">FAQ</Link></li>
              <li><Link to="/help-center" className="hover:text-white transition-colors">Help center</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] mb-5">Company</h4>
            <ul className="space-y-3 text-sm text-slate-400 font-medium">
              <li><Link to="/contact-sales" className="hover:text-white transition-colors">Contact sales</Link></li>
              <li><Link to="/terms" className="hover:text-white transition-colors">Terms of service</Link></li>
              <li><Link to="/privacy" className="hover:text-white transition-colors">Privacy policy</Link></li>
              <li><Link to="/delete-account" className="hover:text-white transition-colors">Delete account</Link></li>
              <li><Link to="/compliance" className="hover:text-white transition-colors">Compliance</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] mb-5">Contact us</h4>
            <ul className="space-y-3 text-sm text-slate-400 font-medium">
              <li>
                <a href={`mailto:${SUPPORT_EMAIL}`} translate="no" className="notranslate hover:text-white transition-colors">
                  {SUPPORT_EMAIL}
                </a>
              </li>
              <li>
                <a href="tel:+15550000000" className="hover:text-white transition-colors">
                  Call us <span translate="no" className="notranslate">+1 (555) 000-0000</span>
                </a>
              </li>
              <li data-no-sentence-case="true">123 Example Street, Suite 100, Anytown, CA 00000 USA</li>
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-white/10 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="min-h-[1rem]">
            <SiteTranslateCredit className="text-xs text-slate-500" />
          </div>

          <div className="flex gap-2 flex-wrap">
            {socialLinks.map((social) => (
              <a
                key={social.name}
                href={social.href}
                target="_blank"
                rel="noreferrer"
                title={social.name}
                className="w-8 h-8 shrink-0 bg-white/10 rounded-full flex items-center justify-center border border-white/10 transition-all duration-300 hover:scale-105 text-slate-400 hover:text-white hover:bg-white/20"
              >
                {social.icon}
              </a>
            ))}
          </div>
        </div>

        <div className="text-center mt-6">
          <p className="text-xs text-slate-500">
            <span data-no-sentence-case="true">
              Copyright {new Date().getFullYear()} {LEGAL_COMPANY_NAME}.
            </span>{' '}
            All rights reserved.
          </p>
        </div>
      </Container>
    </footer>
  );
};

export default Footer;
