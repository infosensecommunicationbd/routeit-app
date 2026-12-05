import React from 'react';

interface AuthCardProps {
  isLoading?: boolean;
  className?: string;
  children: React.ReactNode;
}

const AuthCard: React.FC<AuthCardProps> = ({ isLoading, className = '', children }) => (
  <section className={`relative overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-[0_30px_60px_-35px_rgba(15,23,42,0.45)] ${className}`}>
    {/* The card always wears a hairline of the brand gradient (the merchant's
        colour on tenant pages, Routeit's own elsewhere); it pulses while the
        form is busy. */}
    <div className={`absolute left-0 top-0 h-[3px] w-full bg-brand-gradient ${isLoading ? 'animate-pulse' : ''}`} />
    <div className="p-6 sm:p-8">{children}</div>
  </section>
);

export const AuthPageShell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="relative min-h-screen overflow-hidden mesh-gradient px-4 py-6 sm:py-8 lg:py-10">
    {/* A brand thread pinned across the top of the viewport, and two soft
        glows of the brand gradient behind the panels — both re-tint with the
        merchant's colour wherever applyTenantBranding has run. */}
    <div className="pointer-events-none fixed inset-x-0 top-0 z-10 h-1 bg-brand-gradient" aria-hidden="true" />
    <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand-gradient opacity-[0.13] blur-3xl" aria-hidden="true" />
    <div className="pointer-events-none absolute -bottom-40 -left-32 h-96 w-96 rounded-full bg-brand-gradient opacity-[0.10] blur-3xl" aria-hidden="true" />
    <div className="relative mx-auto w-full max-w-6xl">
      <div className="grid items-start gap-6 lg:grid-cols-[1.15fr_0.85fr]">{children}</div>
    </div>
  </div>
);

export const AuthCenteredShell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="relative min-h-screen overflow-hidden mesh-gradient flex items-center justify-center px-4 py-6">
    <div className="pointer-events-none fixed inset-x-0 top-0 z-10 h-1 bg-brand-gradient" aria-hidden="true" />
    <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand-gradient opacity-[0.13] blur-3xl" aria-hidden="true" />
    <div className="relative w-full max-w-md">{children}</div>
  </div>
);

export default AuthCard;
