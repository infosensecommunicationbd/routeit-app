import React from 'react';
import { branchPinHtml, PIN_DIMENSIONS, PIN_COLORS } from '../MapPins';

/**
 * Renderer-agnostic center pin overlay used during pin-placement mode.
 *
 * Both the Leaflet and Google Maps renderers mount this on top of the map
 * div. It's pure absolutely-positioned HTML with `pointer-events: none` so
 * pan/zoom gestures pass through to the underlying map. The pin lifts ~8 px
 * while panning so it reads as "picked up" mid-drag.
 *
 * Two variants:
 *   - default: a plain coloured circle pin (for pickup / dropoff placement)
 *   - branch: the merchant's circular logo pin (for branch placement in
 *     Settings → Locations). Pulses + lifts mid-drag like the default.
 */

export interface MapCenterPinOverlayProps {
  color: string;
  isPanning: boolean;
  /** When set, renders the merchant logo pin instead of the plain coloured pin. */
  branch?: {
    avatar?: string | null;
    fallbackText?: string;
    badge?: string | null;
    size?: 'md' | 'sm';
  } | null;
}

const MapCenterPinOverlay: React.FC<MapCenterPinOverlayProps> = ({ color, isPanning, branch = null }) => {
  if (branch) {
    const dims = branch.size === 'sm' ? PIN_DIMENSIONS.branchSm : PIN_DIMENSIONS.branch;
    const html = branchPinHtml({
      avatar: branch.avatar ?? null,
      fallbackText: branch.fallbackText ?? 'B',
      badge: branch.badge ?? null,
      size: branch.size ?? 'md',
    });
    const lifted = isPanning ? -dims.anchorY - 8 : -dims.anchorY;
    return (
      <>
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 z-[400]"
          style={{
            transform: `translate(-${dims.anchorX}px, ${lifted}px)`,
            transition: 'transform 180ms cubic-bezier(0.2, 0.8, 0.2, 1)',
          }}
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: html }}
        />
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 z-[399]"
          style={{ transform: 'translate(-50%, -50%)' }}
          aria-hidden="true"
        >
          <span
            className="block h-3 w-3 rounded-full"
            style={{
              backgroundColor: PIN_COLORS.driver,
              opacity: 0.35,
              animation: 'routeit-pin-pulse 1.6s ease-out infinite',
            }}
          />
          <style>{`@keyframes routeit-pin-pulse { 0% { transform: scale(0.6); opacity: 0.45; } 80% { transform: scale(2.4); opacity: 0; } 100% { transform: scale(2.4); opacity: 0; } }`}</style>
        </div>
      </>
    );
  }
  return (
    <>
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 z-[400]"
        style={{
          transform: `translate(-20px, ${isPanning ? '-58px' : '-50px'})`,
          transition: 'transform 180ms cubic-bezier(0.2, 0.8, 0.2, 1)',
        }}
        aria-hidden="true"
      >
        <div
          style={{
            position: 'relative',
            width: 40,
            height: 50,
            filter: 'drop-shadow(0 3px 5px rgba(0,0,0,0.25))',
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: '50%',
              bottom: 0,
              transform: 'translateX(-50%)',
              width: 0,
              height: 0,
              borderLeft: '6px solid transparent',
              borderRight: '6px solid transparent',
              borderTop: `10px solid ${color}`,
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: 40,
              height: 40,
              borderRadius: '50%',
              background: '#FFFFFF',
              padding: 3,
              boxSizing: 'border-box',
            }}
          >
            <div
              style={{
                width: '100%',
                height: '100%',
                borderRadius: '50%',
                background: color,
              }}
            />
          </div>
        </div>
      </div>
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 z-[399]"
        style={{ transform: 'translate(-50%, -50%)' }}
        aria-hidden="true"
      >
        <span
          className="block h-3 w-3 rounded-full"
          style={{
            backgroundColor: color,
            opacity: 0.35,
            animation: 'routeit-pin-pulse 1.6s ease-out infinite',
          }}
        />
        <style>{`@keyframes routeit-pin-pulse { 0% { transform: scale(0.6); opacity: 0.45; } 80% { transform: scale(2.4); opacity: 0; } 100% { transform: scale(2.4); opacity: 0; } }`}</style>
      </div>
    </>
  );
};

export default MapCenterPinOverlay;
