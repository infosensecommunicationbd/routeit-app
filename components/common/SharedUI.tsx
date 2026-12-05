
import React from 'react';

interface UIProps {
  children: React.ReactNode;
  className?: string;
}

export const Container: React.FC<UIProps> = ({ children, className = "" }) => (
  <div className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${className}`}>
    {children}
  </div>
);

export const Section: React.FC<UIProps & { id?: string, reveal?: boolean }> = ({ children, className = "", id, reveal = true }) => (
  <section id={id} className={`py-8 lg:py-12 ${reveal ? 'reveal' : ''} ${className}`}>
    {children}
  </section>
);

// Fix: Replaced keyof JSX.IntrinsicElements with any to bypass global JSX namespace detection issues
export const Heading: React.FC<UIProps & { level?: 1 | 2 | 3, gradient?: boolean }> = ({ children, className = "", level = 2, gradient = false }) => {
  const baseStyle = `font-bold tracking-tighter leading-tight font-['Space_Grotesk'] ${gradient ? 'text-brand-gradient' : 'text-slate-900'}`;
  const sizes = {
    1: "text-5xl lg:text-8xl",
    2: "text-4xl lg:text-6xl",
    3: "text-2xl lg:text-3xl"
  };
  const Tag = `h${level}` as any;
  return <Tag className={`${baseStyle} ${sizes[level]} ${className}`}>{children}</Tag>;
};

export const Card: React.FC<UIProps & { onClick?: () => void }> = ({ children, className = "", onClick }) => (
  <div
    onClick={onClick}
    className={`bg-white p-8 lg:p-10 rounded-[15px] border border-slate-100 shadow-sm hover:shadow-xl hover:-translate-y-2 transition-all duration-500 flex flex-col ${onClick ? 'cursor-pointer' : ''} ${className}`}
  >
    {children}
  </div>
);

export const Button: React.FC<UIProps & { variant?: 'primary' | 'secondary' | 'ghost', onClick?: () => void, type?: 'button' | 'submit' }> = ({ children, className = "", variant = 'primary', onClick, type = 'button' }) => {
  const variants = {
    primary: "bg-brand-gradient text-white shadow-[0_10px_30px_rgba(37,72,171,0.2)] hover:shadow-[0_20px_40px_rgba(37,72,171,0.35)]",
    secondary: "bg-slate-900 text-white shadow-xl hover:bg-slate-800",
    ghost: "bg-white border border-slate-200 text-slate-800 hover:bg-slate-50"
  };
  return (
    <button
      type={type}
      onClick={onClick}
      className={`btn-ui btn-ui-lg px-8 rounded-[15px] font-bold text-base transition-all active:scale-95 disabled:opacity-50 ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
};

export const Badge: React.FC<UIProps & { color?: 'blue' | 'green' | 'cyan' }> = ({ children, className = "", color = 'blue' }) => {
  const colors = {
    blue: "bg-linear-to-r from-blue-50 to-cyan-50 text-[#2548AB] border-blue-200/50",
    green: "bg-linear-to-r from-green-50 to-emerald-50 text-[#00C966] border-green-200/50",
    cyan: "bg-linear-to-r from-cyan-50 to-blue-50 text-[#00B7D1] border-cyan-200/50"
  };
  const dotColors = {
    blue: "bg-linear-to-br from-[#2548AB] to-[#00B7D1]",
    green: "bg-linear-to-br from-[#00C966] to-[#00D97B]",
    cyan: "bg-linear-to-br from-[#00B7D1] to-[#00D9E6]"
  };
  return (
    <span className={`inline-flex items-center gap-2.5 px-4 py-1.5 rounded-[15px] border backdrop-blur-sm text-[11px] font-black uppercase tracking-[0.15em] shadow-sm ${colors[color]} ${className}`}>
      <span className={`w-2 h-2 rounded-full ${dotColors[color]} animate-pulse shadow-lg`}></span>
      {children}
    </span>
  );
};
