import React from 'react';

/** Compact outline icon set for the driver dashboard widgets.
 *  All inherit `currentColor`; pass a sizing className (default h-4 w-4). */
type IconProps = { className?: string };
const S: React.FC<IconProps & { d: string; fill?: boolean }> = ({ className = 'h-4 w-4', d, fill }) =>
  fill ? (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
  ) : (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d={d} />
    </svg>
  );

export const DollarIcon: React.FC<IconProps> = (p) => <S {...p} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />;
export const TruckIcon: React.FC<IconProps> = (p) => <S {...p} d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h3.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0" />;
export const ClockIcon: React.FC<IconProps> = (p) => <S {...p} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />;
export const CheckBadgeIcon: React.FC<IconProps> = (p) => <S {...p} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />;
export const StarIcon: React.FC<IconProps> = (p) => <S {...p} fill d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />;
export const WalletIcon: React.FC<IconProps> = (p) => <S {...p} d="M3 10h18M7 15h2m8-9H5a2 2 0 00-2 2v10a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2z" />;
export const RouteIcon: React.FC<IconProps> = (p) => <S {...p} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z" />;
export const HeadsetIcon: React.FC<IconProps> = (p) => <S {...p} d="M18.364 5.636A9 9 0 003 12v3a2 2 0 002 2h1a1 1 0 001-1v-3a1 1 0 00-1-1H5a7 7 0 0114 0h-1a1 1 0 00-1 1v3a1 1 0 001 1h1a2 2 0 002-2v-1m-3 5a3 3 0 01-3 3h-1" />;
export const ChatIcon: React.FC<IconProps> = (p) => <S {...p} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.86 9.86 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />;
export const AlertIcon: React.FC<IconProps> = (p) => <S {...p} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />;
export const GiftIcon: React.FC<IconProps> = (p) => <S {...p} d="M12 8v13m0-13a3 3 0 10-3-3m3 3a3 3 0 013-3M5 8h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V9a1 1 0 011-1zm0 4v8a1 1 0 001 1h12a1 1 0 001-1v-8" />;
export const PhoneIcon: React.FC<IconProps> = (p) => <S {...p} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />;
export const BoltIcon: React.FC<IconProps> = (p) => <S {...p} fill d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" />;
export const TrendUpIcon: React.FC<IconProps> = (p) => <S {...p} d="M3 17l6-6 4 4 8-8m0 0h-5m5 0v5" />;
export const ArrowRightIcon: React.FC<IconProps> = (p) => <S {...p} d="M9 5l7 7-7 7" />;
export const RainIcon: React.FC<IconProps> = (p) => <S {...p} d="M16 13v6m-4-4v6m8-9a4 4 0 00-1.34-7.77A5.5 5.5 0 005.5 9 4.5 4.5 0 007 17.78" />;
export const SunIcon: React.FC<IconProps> = (p) => <S {...p} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />;
export const CloudIcon: React.FC<IconProps> = (p) => <S {...p} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 00-9.78 1.528A4 4 0 003 15z" />;
export const CalendarIcon: React.FC<IconProps> = (p) => <S {...p} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />;
export const PackageIcon: React.FC<IconProps> = (p) => <S {...p} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />;
export const UsersIcon: React.FC<IconProps> = (p) => <S {...p} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />;
