/**
 * Implementation of the `MapRenderer` interface (see
 * `components/common/MapContainer.tsx`). When changing this file, ensure
 * the equivalent change lands in the sibling renderer
 * (`./GoogleMap.tsx`) and run `docs/MAP_PARITY_CHECK.md`.
 *
 * Provider-specific notes (acknowledged divergences forced by Leaflet's
 * underlying API; the Google sibling carries the matching counter-notes):
 *   - Dashed routes use Leaflet `dashArray: '2 8'` on a single
 *     `L.polyline` with `lineCap: 'round'` / `lineJoin: 'round'`.
 *   - Gradient routes render as 40 short interpolated polylines; round
 *     line-caps make adjacent segments overlap with no hairline gap, so
 *     the gradient reads as a single continuous stroke at every zoom
 *     level.
 *   - Dark mode swaps the basemap to CARTO dark tiles
 *     (`basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png`).
 *   - Heatmap support loads `leaflet.heat` on demand from CDN.
 */
import React, { useEffect, useRef, useState } from 'react';
import { pickupPinHtml, dropoffPinHtml, driverPinHtml, branchPinHtml, routeStepPinHtml, PIN_DIMENSIONS } from '../MapPins';
import type { MapContainerProps, MapMarker } from '../MapContainer';
import { MARKER_COLORS, createFallbackMarkerSvg } from './markerVisuals';
import MapCenterPinOverlay from './MapCenterPinOverlay';
import { buildGradientSegments, ROUTE_GRADIENTS } from '../../../utils/routeGradient';

/**
 * Sample 3 evenly-spaced points along a polyline (25%, 50%, 75% of
 * cumulative arc length) and return each point + the local bearing so
 * a divIcon arrow can be rotated to match the line's direction. Three
 * arrows is enough to read direction even at small zoom levels without
 * cluttering shorter legs.
 *
 * Distances are computed in lat/lng space (good enough for ranking
 * positions along a single short polyline — no equal-area projection
 * needed). Bearing comes from atan2 in screen-space units, which on a
 * Web Mercator basemap matches what the user actually sees.
 */
function sampleArrowsAlongPath(
  points: Array<{ lat: number; lng: number }>,
): Array<{ lat: number; lng: number; bearingDeg: number }> {
  if (points.length < 2) return [];
  const segLens: number[] = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const dLat = points[i].lat - points[i - 1].lat;
    const dLng = points[i].lng - points[i - 1].lng;
    const len = Math.hypot(dLat, dLng);
    segLens.push(len);
    total += len;
  }
  if (total === 0) return [];
  const fractions = [0.25, 0.5, 0.75];
  const out: Array<{ lat: number; lng: number; bearingDeg: number }> = [];
  for (const f of fractions) {
    const target = total * f;
    let acc = 0;
    for (let i = 0; i < segLens.length; i++) {
      if (acc + segLens[i] >= target) {
        const t = segLens[i] === 0 ? 0 : (target - acc) / segLens[i];
        const a = points[i];
        const b = points[i + 1];
        const lat = a.lat + (b.lat - a.lat) * t;
        const lng = a.lng + (b.lng - a.lng) * t;
        // Bearing in screen coords: y grows DOWN on screen but UP in
        // lat. Negate dLat so 0° points up (north on most basemaps),
        // 90° east, etc. The CSS rotate() then aligns the arrow tip.
        const bearingDeg = (Math.atan2(b.lng - a.lng, -(b.lat - a.lat)) * 180) / Math.PI;
        out.push({ lat, lng, bearingDeg });
        break;
      }
      acc += segLens[i];
    }
  }
  return out;
}

/** Place small directional-arrow markers along the polyline so the
 *  user can tell at a glance which way the route flows — useful when
 *  two legs overlap and a stroke alone isn't enough to disambiguate. */
function drawArrowsAlongPath(
  L: any,
  layer: any,
  points: Array<{ lat: number; lng: number }>,
  color: string,
): void {
  const arrows = sampleArrowsAlongPath(points);
  for (const { lat, lng, bearingDeg } of arrows) {
    const html =
      `<div style="transform:rotate(${bearingDeg}deg);width:14px;height:14px;display:flex;align-items:center;justify-content:center">` +
        `<svg width="12" height="12" viewBox="0 0 12 12" xmlns="http://www.w3.org/2000/svg">` +
          `<path d="M6 1 L10 9 L6 7 L2 9 Z" fill="${color}" stroke="#FFFFFF" stroke-width="0.8" stroke-linejoin="round"/>` +
        `</svg>` +
      `</div>`;
    const icon = L.divIcon({
      html,
      iconSize: [14, 14],
      iconAnchor: [7, 7],
      className: 'routeit-route-arrow',
    });
    L.marker([lat, lng], { icon, interactive: false, keyboard: false }).addTo(layer);
  }
}

/**
 * Wraps a pin's HTML in a translucent red dashed ring when the marker is
 * flagged as a warning (e.g. dropoff outside the merchant's delivery zone).
 * The ring is purely visual — pointer events still hit the underlying pin
 * so drag/click work normally. Returns the input HTML unchanged when no
 * warning is set.
 */
function maybeWrapWithWarning(pinHtml: string, warning: boolean | undefined): string {
  if (!warning) return pinHtml;
  return (
    `<div style="position:relative;width:100%;height:100%">` +
    `<div class="routeit-warning-ring" aria-hidden="true"></div>` +
    pinHtml +
    `</div>`
  );
}

/**
 * OpenStreetMap / Leaflet renderer.
 *
 * Loads Leaflet from the CDN once per page, mounts a tile-layer map, and
 * keeps marker / route layers in sync with the props it receives. Driver
 * markers are reused across renders so their position can be tween-animated
 * for a real-time feel at our 5 s polling cadence.
 */

const TILE_THEMES: Record<NonNullable<MapContainerProps['tileTheme']>, { url: string; attribution: string }> = {
  standard: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
  dark: {
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> · &copy; <a href="https://carto.com/attributions">CARTO</a>',
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution:
      'Tiles &copy; Esri - Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
  },
};

const LeafletMap: React.FC<MapContainerProps> = ({
  center = { lat: 11.5564, lng: 104.9282 },
  zoom = 13,
  markers = [],
  routes = [],
  polygons = [],
  heatmapPoints = [],
  tileTheme = 'standard',
  className,
  style,
  onMarkerClick,
  interactive = true,
  fitBounds,
  recenterNonce,
  onMapClick,
  centerPin = null,
  onMoveEnd,
}) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersLayerRef = useRef<any>(null);
  const routesLayerRef = useRef<any>(null);
  const polygonsLayerRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);
  const heatLayerRef = useRef<any>(null);
  const heatLoadedRef = useRef(false);
  const onMoveEndRef = useRef(onMoveEnd);
  const onMapClickRef = useRef(onMapClick);
  const [leafletLoaded, setLeafletLoaded] = useState(false);
  // Flips true the moment the Leaflet map INSTANCE exists (set right after
  // `mapInstanceRef.current = map`), false on teardown. The data effects
  // (routes / markers / polygons / heatmap) below list this in their deps so
  // they re-run once the map is ready. Without it, those effects depend only
  // on their data props: if the geometry/markers are already present when the
  // renderer (re)mounts — a fullscreen toggle remounts the whole map subtree,
  // and a cold open can resolve the road route before the Leaflet CDN's onload
  // fires — the effect runs once while mapInstanceRef.current is still null,
  // early-returns, and NEVER re-fires, so the line and pins never draw. This is
  // the Leaflet-side parity for GoogleMap, which already lists `googleMaps` in
  // every sibling effect. Leaflet/OSM is the DEFAULT provider, so this gap was
  // a primary cause of "the line doesn't show when the map opens."
  const [mapReady, setMapReady] = useState(false);
  // Framing state, shared between the fit effect and the resize handler.
  const lastFittedHashRef = useRef<string | null>(null);
  const refitRef = useRef<(() => void) | null>(null);
  const userMovedMapRef = useRef(false);
  const [isPanning, setIsPanning] = useState(false);

  useEffect(() => { onMoveEndRef.current = onMoveEnd; }, [onMoveEnd]);
  useEffect(() => { onMapClickRef.current = onMapClick; }, [onMapClick]);

  // Load Leaflet CSS + JS dynamically
  useEffect(() => {
    // Inject the pulse animation keyframes once. Used by `driverPinHtml`'s
    // halo when `pulse: true` — the halo expands and fades out, looping.
    if (!document.querySelector('style[data-routeit-pulse]')) {
      const style = document.createElement('style');
      style.setAttribute('data-routeit-pulse', '1');
      style.textContent =
        '@keyframes routeit-pulse-anim{0%{transform:scale(0.85);opacity:0.85;}' +
        '70%{transform:scale(1.6);opacity:0;}100%{transform:scale(1.6);opacity:0;}}' +
        '.routeit-pulse{animation:routeit-pulse-anim 1.6s ease-out infinite;}' +
        // Warning ring — soft red dashed circle that pulses around a pin
        // flagged as out-of-zone or otherwise needing attention. Sized
        // relative to the wrapper so it scales with the pin's footprint;
        // pointer-events:none keeps drag/click on the pin itself working.
        '@keyframes routeit-warning-anim{0%{transform:translate(-50%,-50%) scale(0.9);opacity:0.85;}' +
        '70%{transform:translate(-50%,-50%) scale(1.3);opacity:0.15;}' +
        '100%{transform:translate(-50%,-50%) scale(1.3);opacity:0;}}' +
        '.routeit-warning-ring{position:absolute;left:50%;top:34%;width:48px;height:48px;' +
        'border:2px dashed rgba(239,68,68,0.85);border-radius:9999px;pointer-events:none;' +
        'transform:translate(-50%,-50%);' +
        'animation:routeit-warning-anim 1.8s ease-out infinite;}';
      document.head.appendChild(style);
    }
    if ((window as any).L) { setLeafletLoaded(true); return; }

    const existingLink = document.querySelector('link[data-routeit-leaflet]');
    if (!existingLink) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      link.setAttribute('data-routeit-leaflet', '1');
      document.head.appendChild(link);
    }

    const existingScript = document.querySelector('script[data-routeit-leaflet]') as HTMLScriptElement | null;
    if (existingScript) {
      if ((window as any).L) {
        setLeafletLoaded(true);
      } else {
        existingScript.addEventListener('load', () => setLeafletLoaded(true), { once: true });
      }
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.setAttribute('data-routeit-leaflet', '1');
    script.onload = () => setLeafletLoaded(true);
    document.head.appendChild(script);
  }, []);

  // Initialize map
  useEffect(() => {
    if (!leafletLoaded || !mapRef.current || mapInstanceRef.current) return;
    const L = (window as any).L;
    if (!L) return;

    const map = L.map(mapRef.current, {
      center: [center.lat, center.lng],
      zoom,
      zoomControl: false,
      dragging: interactive,
      scrollWheelZoom: interactive,
      doubleClickZoom: interactive,
      touchZoom: interactive,
      attributionControl: true,
      // Lock the camera to a single world copy. Without these settings
      // OSM tiles wrap horizontally past the antimeridian — the same
      // lat/lng marker then renders at multiple x positions, so a
      // single driver can appear two or three times across the
      // viewport, AND continents (e.g. Europe/Asia) appear on both
      // edges of a wide viewport at world zoom. `worldCopyJump: false`
      // keeps Leaflet from teleporting markers between copies;
      // `maxBounds` + `maxBoundsViscosity: 1.0` make the bounds
      // perfectly inelastic so the user can't pan past the
      // antimeridian; `minZoom: 3` is the lowest zoom that fits one
      // full world copy in a typical 1280–2560 px dashboard viewport
      // without ever revealing the wrap. Earlier this was minZoom: 2
      // (world width ~1024 px) which let the world wrap show on any
      // monitor wider than ~1100 px.
      worldCopyJump: false,
      // Mercator's projection blows up past ~85.05° lat (rows go to
      // infinity). Clamping bounds to ±85 mirrors what Google enforces
      // and prevents the polar "stretch" you get if the user pans the
      // camera against the upper edge — Leaflet would otherwise let
      // them slide into latitudes the tile renderer can't draw, leaving
      // a gray strip at the top of the viewport.
      maxBounds: [[-85, -180], [85, 180]],
      maxBoundsViscosity: 1.0,
      // minZoom 4 = 4096 px world width at the lowest zoom level.
      // Anything lower would let the world become smaller than a wide
      // dashboard viewport (1920+) and the empty space on either side
      // would re-render wrapped tile copies — the visual "drag the map
      // 360° in a loop" the merchant reported even with `noWrap: true`
      // and `worldCopyJump: false` set. minZoom 3 (2048 px) wasn't
      // enough; 4 fits one full world copy on every screen we ship to
      // and still lets the dispatcher see a whole continent at once.
      minZoom: 4,
      maxZoom: 19,
    });

    if (interactive) {
      L.control.zoom({ position: 'topright' }).addTo(map);
    }

    const initialTheme = TILE_THEMES[tileTheme] ?? TILE_THEMES.standard;
    tileLayerRef.current = L.tileLayer(initialTheme.url, {
      attribution: initialTheme.attribution,
      maxZoom: 19,
      // Suppresses the tile renderer from drawing the world a second
      // time outside [-180, 180] — pairs with `worldCopyJump: false`
      // above to fully eliminate the duplicated-pin symptom.
      noWrap: true,
    }).addTo(map);

    // Polygons render below routes so a service-area shape doesn't fight the
    // active route line for attention. Routes go above polygons; markers go
    // above both. addTo() order = stacking order on the map pane.
    polygonsLayerRef.current = L.layerGroup().addTo(map);
    routesLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    // Announce readiness so the data effects (routes/markers/polygons/heatmap)
    // re-run now that the instance + layer groups exist.
    setMapReady(true);

    map.on('movestart', () => setIsPanning(true));
    map.on('moveend', () => {
      setIsPanning(false);
      const c = map.getCenter();
      onMoveEndRef.current?.({ lat: c.lat, lng: c.lng });
    });

    if (interactive) {
      map.on('click', (event: any) => {
        onMapClickRef.current?.({ lat: event.latlng.lat, lng: event.latlng.lng });
      });
    }

    // Recompute the map size once the container reaches its final
    // dimensions. The 200ms timeout covers the common case, but a modal or
    // panel that animates its height open (e.g. the Order preview viewer)
    // can settle AFTER that fires, leaving Leaflet with a half-loaded pane —
    // the classic "bottom half of the map is black" symptom. A ResizeObserver
    // re-invalidates on every container resize, and a rAF pass catches the
    // first post-layout frame, so tiles fill the whole area no matter when
    // the host finishes sizing.
    //
    // Resizing also re-frames the pins: a fit worked out while the container
    // was still small (a modal opening, a panel sliding in) leaves one pin
    // outside the final frame. It is re-applied until the person moves the
    // map themselves — after that the view is theirs.
    const container = mapRef.current;
    const markUserMoved = () => { userMovedMapRef.current = true; };
    const userGestures = ['mousedown', 'touchstart', 'wheel', 'keydown'] as const;
    userGestures.forEach((type) => container?.addEventListener(type, markUserMoved, { passive: true }));
    const settleSize = () => {
      map.invalidateSize();
      if (!userMovedMapRef.current) refitRef.current?.();
    };
    const sizeTimer = setTimeout(settleSize, 200);
    const rafId = requestAnimationFrame(settleSize);
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && container) {
      resizeObserver = new ResizeObserver(settleSize);
      resizeObserver.observe(container);
    }

    return () => {
      clearTimeout(sizeTimer);
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      userGestures.forEach((type) => container?.removeEventListener(type, markUserMoved));
      map.remove();
      mapInstanceRef.current = null;
      // A map built again later (provider switch, remount) starts unframed.
      lastFittedHashRef.current = null;
      userMovedMapRef.current = false;
      setMapReady(false);
    };
  }, [leafletLoaded]);

  // Track the props we last applied so we don't fight the user's pan/zoom.
  // Without this, every parent re-render that echoed back the user's panned
  // center (via onMoveEnd) would re-call setView with the prop `zoom`
  // (which is constant), snapping the user's zoom-out back to whatever the
  // parent declared. We now only call setView when the *prop* actually
  // changed since last apply — user-initiated pan/zoom inside the map is
  // left alone.
  const lastAppliedViewRef = useRef<{ lat: number; lng: number; zoom: number } | null>(null);
  useEffect(() => {
    if (!mapInstanceRef.current) return;

    const last = lastAppliedViewRef.current;
    const centerChanged = !last
      || Math.abs(last.lat - center.lat) > 1e-6
      || Math.abs(last.lng - center.lng) > 1e-6;
    const zoomChanged = !last || last.zoom !== zoom;

    if (!centerChanged && !zoomChanged) return;

    // fitBounds owns the framing when active — but we still apply
    // explicit zoom changes so the user-driven +/- chips work
    // (parity with GoogleMap; without this the manual zoom override
    // was silently ignored whenever fitBounds was set).
    const fitActive = !!fitBounds && fitBounds.length >= 2;
    if (fitActive) {
      if (zoomChanged) {
        mapInstanceRef.current.setZoom(zoom);
        lastAppliedViewRef.current = { lat: center.lat, lng: center.lng, zoom };
      }
      return;
    }

    if (centerChanged && zoomChanged) {
      mapInstanceRef.current.setView([center.lat, center.lng], zoom);
    } else if (centerChanged) {
      // Pan only — preserve the user's current zoom level.
      mapInstanceRef.current.panTo([center.lat, center.lng]);
    } else {
      mapInstanceRef.current.setZoom(zoom);
    }

    lastAppliedViewRef.current = { lat: center.lat, lng: center.lng, zoom };
  }, [center.lat, center.lng, zoom, fitBounds]);

  // Fit bounds when provided — but only when the *set of points* genuinely
  // changes. Without this, every parent re-render that produces a new
  // fitBounds array (e.g. the 3 s driver-position poll, status-bar
  // recomputes, marker hover state) would re-fire fitBounds() and snap
  // the user's manual zoom/pan back to the framed view. We hash the
  // bounds points (rounded to ~1 m) and compare against the last
  // applied hash so steady-state polls are a no-op.
  //
  // `mapReady` is a dependency because the map instance is created in a later
  // effect pass than the first run of this one: without it a map that received
  // its bounds on first render (the customer wizard's route preview) never
  // framed them and stayed on the default centre.
  useEffect(() => {
    const applyFit = () => {
      const map = mapInstanceRef.current;
      const L = (window as any).L;
      if (!map || !L || !fitBounds || fitBounds.length < 2) return;
      const bounds = L.latLngBounds(fitBounds.map((p: { lat: number; lng: number }) => [p.lat, p.lng]));
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
      // Floor the zoom at 6 so two accidentally-far points don't drop the
      // camera into a useless continental view. Mirrors the same cap in
      // GoogleMap so both providers behave identically.
      if (map.getZoom() < 6) {
        map.setZoom(6);
      }
    };
    // The resize handler re-applies whatever the current bounds are.
    refitRef.current = applyFit;

    if (!mapReady || !mapInstanceRef.current || !fitBounds || fitBounds.length < 2) return;
    // `recenterNonce` folded into the hash so a parent bump (e.g. "Navigate to
    // pickup") forces a re-fit even when the points are unchanged, while
    // steady-state polls (same nonce + points) stay a no-op.
    const hash = `${recenterNonce ?? ''}|` + fitBounds
      .map((p: { lat: number; lng: number }) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`)
      .join('|');
    if (lastFittedHashRef.current === hash) return;
    applyFit();
    // New points (or an explicit recentre) are framed for the person again.
    userMovedMapRef.current = false;
    lastFittedHashRef.current = hash;
  }, [fitBounds, recenterNonce, mapReady]);

  // Reuse Leaflet marker instances across renders so driver markers can
  // smoothly animate from one position to the next.
  const markerInstancesRef = useRef<Record<string, any>>({});
  const markerAnimationsRef = useRef<Record<string, number>>({});

  useEffect(() => {
    if (!mapInstanceRef.current || !markersLayerRef.current) return;
    const L = (window as any).L;
    if (!L) return;

    const existing = markerInstancesRef.current;
    const seen = new Set<string>();

    const buildIcon = (m: MapMarker) => {
      if (m.type === 'driver') {
        // Photo mode engages whenever the marker carries an avatar URL —
        // driverPinHtml shows the photo with a small vehicle badge; markers
        // without a photo keep the rotating vehicle-icon look. Same rule on
        // every surface and both renderers.
        return L.divIcon({
          html: driverPinHtml({
            vehicleType: m.vehicleType ?? 'car',
            heading: typeof m.heading === 'number' ? m.heading : null,
            status: m.driverStatus ?? null,
            pulse: !!m.pulse,
            dimmed: !!m.dimmed,
            avatar: m.avatar ?? null,
            fallbackText: m.label ?? null,
            caption: m.caption ?? null,
          }),
          iconSize: [PIN_DIMENSIONS.driver.width, PIN_DIMENSIONS.driver.height],
          iconAnchor: [PIN_DIMENSIONS.driver.anchorX, PIN_DIMENSIONS.driver.anchorY],
          popupAnchor: [0, -PIN_DIMENSIONS.driver.anchorY],
          className: 'routeit-driver-marker',
        });
      }
      if (m.type === 'pickup') {
        return L.divIcon({
          html: maybeWrapWithWarning(pickupPinHtml({ avatar: m.avatar, fallbackText: 'P', caption: m.caption ?? null }), m.warning),
          iconSize: [PIN_DIMENSIONS.pickup.width, PIN_DIMENSIONS.pickup.height],
          iconAnchor: [PIN_DIMENSIONS.pickup.anchorX, PIN_DIMENSIONS.pickup.anchorY],
          popupAnchor: [0, -PIN_DIMENSIONS.pickup.anchorY],
          className: 'routeit-pickup-marker',
        });
      }
      if (m.type === 'dropoff') {
        return L.divIcon({
          html: maybeWrapWithWarning(dropoffPinHtml({ avatar: m.avatar, fallbackText: m.label || 'E', caption: m.caption ?? null }), m.warning),
          iconSize: [PIN_DIMENSIONS.dropoff.width, PIN_DIMENSIONS.dropoff.height],
          iconAnchor: [PIN_DIMENSIONS.dropoff.anchorX, PIN_DIMENSIONS.dropoff.anchorY],
          popupAnchor: [0, -PIN_DIMENSIONS.dropoff.anchorY],
          className: 'routeit-dropoff-marker',
        });
      }
      if (m.type === 'branch') {
        const dims = m.size === 'sm' ? PIN_DIMENSIONS.branchSm : PIN_DIMENSIONS.branch;
        return L.divIcon({
          html: branchPinHtml({
            avatar: m.avatar,
            fallbackText: m.label || 'B',
            badge: m.badge ?? null,
            size: m.size ?? 'md',
          }),
          iconSize: [dims.width, dims.height],
          iconAnchor: [dims.anchorX, dims.anchorY],
          popupAnchor: [0, -dims.anchorY],
          className: 'routeit-branch-marker',
        });
      }
      if (m.type === 'route-step') {
        return L.divIcon({
          html: routeStepPinHtml({ badge: m.badge ?? m.label ?? '1', color: m.color }),
          iconSize: [PIN_DIMENSIONS.routeStep.width, PIN_DIMENSIONS.routeStep.height],
          iconAnchor: [PIN_DIMENSIONS.routeStep.anchorX, PIN_DIMENSIONS.routeStep.anchorY],
          popupAnchor: [0, -PIN_DIMENSIONS.routeStep.anchorY],
          className: 'routeit-route-step-marker',
        });
      }
      if (m.type === 'user-location') {
        // "You are here" — same Google-style blue dot the GoogleMap
        // renderer paints. Centred anchor so the dot lands exactly on
        // the GPS coords. Re-uses the shared `.routeit-pulse` class
        // registered once at module mount.
        return L.divIcon({
          html:
            '<div style="position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;">' +
              '<span class="routeit-pulse" style="position:absolute;width:36px;height:36px;border-radius:9999px;background:rgba(37,72,171,0.35);"></span>' +
              '<span style="position:relative;width:18px;height:18px;border-radius:9999px;background:#2548AB;border:3px solid #ffffff;box-shadow:0 1px 4px rgba(0,0,0,0.35);"></span>' +
            '</div>',
          iconSize: [48, 48],
          iconAnchor: [24, 24],
          popupAnchor: [0, -24],
          className: 'routeit-user-location-marker',
        });
      }
      const color = m.color || MARKER_COLORS[m.type || 'default'] || MARKER_COLORS.default;
      return L.icon({
        iconUrl: createFallbackMarkerSvg(color, m.label),
        iconSize: [PIN_DIMENSIONS.pickup.width, PIN_DIMENSIONS.pickup.height],
        iconAnchor: [PIN_DIMENSIONS.pickup.anchorX, PIN_DIMENSIONS.pickup.anchorY],
        popupAnchor: [0, -PIN_DIMENSIONS.pickup.anchorY],
      });
    };

    markers.forEach(m => {
      seen.add(m.id);
      const prior = existing[m.id];

      if (prior) {
        const fromLatLng = prior.getLatLng();
        const fromLat = fromLatLng.lat;
        const fromLng = fromLatLng.lng;
        const toLat = m.lat;
        const toLng = m.lng;

        if (fromLat !== toLat || fromLng !== toLng) {
          const startTs = performance.now();
          const duration = m.type === 'driver' ? 800 : 0;
          if (markerAnimationsRef.current[m.id]) {
            cancelAnimationFrame(markerAnimationsRef.current[m.id]);
          }
          if (duration === 0) {
            prior.setLatLng([toLat, toLng]);
          } else {
            const step = (now: number) => {
              const t = Math.min(1, (now - startTs) / duration);
              const eased = 1 - Math.pow(1 - t, 3);
              prior.setLatLng([
                fromLat + (toLat - fromLat) * eased,
                fromLng + (toLng - fromLng) * eased,
              ]);
              if (t < 1) {
                markerAnimationsRef.current[m.id] = requestAnimationFrame(step);
              } else {
                delete markerAnimationsRef.current[m.id];
              }
            };
            markerAnimationsRef.current[m.id] = requestAnimationFrame(step);
          }
        }

        prior.setIcon(buildIcon(m));
        if (prior.setZIndexOffset) prior.setZIndexOffset(m.type === 'route-step' ? 1000 : 0);

        // Sync draggable state + drag handler on existing markers so the
        // wizard can toggle drag on/off per step (e.g. lock pins after
        // confirmation) without remounting the marker.
        if (prior.dragging) {
          if (m.draggable) prior.dragging.enable();
          else prior.dragging.disable();
        }
        prior.off('dragend');
        if (m.draggable && m.onDragEnd) {
          prior.on('dragend', () => {
            const ll = prior.getLatLng();
            m.onDragEnd?.({ lat: ll.lat, lng: ll.lng });
          });
        }
      } else {
        const marker = L.marker([m.lat, m.lng], {
          icon: buildIcon(m),
          draggable: !!m.draggable,
          zIndexOffset: m.type === 'route-step' ? 1000 : 0,
        }).addTo(markersLayerRef.current);
        if (m.label) {
          marker.bindPopup(`<div style="font-size:12px;font-weight:600">${m.label}</div>${m.type ? `<div style="font-size:11px;color:#64748b;text-transform:capitalize">${m.type}</div>` : ''}`);
        }
        if (onMarkerClick) {
          marker.on('click', () => onMarkerClick(m));
        }
        if (m.draggable && m.onDragEnd) {
          marker.on('dragend', () => {
            const ll = marker.getLatLng();
            m.onDragEnd?.({ lat: ll.lat, lng: ll.lng });
          });
        }
        existing[m.id] = marker;
      }
    });

    Object.keys(existing).forEach((id) => {
      if (!seen.has(id)) {
        if (markerAnimationsRef.current[id]) {
          cancelAnimationFrame(markerAnimationsRef.current[id]);
          delete markerAnimationsRef.current[id];
        }
        markersLayerRef.current.removeLayer(existing[id]);
        delete existing[id];
      }
    });
  }, [markers, onMarkerClick, mapReady]);

  // Update routes
  useEffect(() => {
    if (!mapInstanceRef.current || !routesLayerRef.current) return;
    const L = (window as any).L;
    if (!L) return;

    routesLayerRef.current.clearLayers();

    routes.forEach(r => {
      const latlngs = r.points.map(p => [p.lat, p.lng]);
      if (r.dashed) {
        // Walking connector — single colour even when a gradient is set,
        // because gradient on dotted strokes reads as visual noise.
        L.polyline(latlngs, {
          color: r.color || r.gradient?.to || '#2548AB',
          weight: 3,
          opacity: 0.9,
          lineCap: 'round',
          lineJoin: 'round',
          dashArray: '2 8',
        }).addTo(routesLayerRef.current);
        return;
      }

      // Layered-stroke routes opt out of the white casing so a thinner
      // top route sits directly on a wider bottom one (the user's
      // "gray halo around the blue line where they overlap" effect).
      // Only applies when the caller explicitly sets `weight`.
      const explicitWeight = typeof r.weight === 'number' ? r.weight : null;

      if (explicitWeight === null) {
        // Default: white casing for legibility against any basemap.
        // Width matches GoogleMap's casing (10) so the route reads at the
        // same visual thickness on both providers — Leaflet was 30 %
        // thinner before, which made the OSM-rendered Track modal look
        // visibly different from the Google-rendered Add Order map.
        L.polyline(latlngs, {
          color: '#FFFFFF',
          weight: 10,
          opacity: 0.95,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(routesLayerRef.current);
      }

      // Gradient takes precedence over `color`. When neither is set we
      // default to the cyan→green palette that matches the pickup pin's
      // tail and the dropoff pin's head — the line visually flows out of
      // one pin and into the other.
      if (r.color) {
        const colored = L.polyline(latlngs, {
          color: r.color,
          // 6 == GoogleMap's colored-stroke weight; the previous 4 made
          // Leaflet routes look noticeably thinner.
          weight: explicitWeight ?? 6,
          opacity: 1,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(routesLayerRef.current);
        if (r.arrows) {
          drawArrowsAlongPath(L, routesLayerRef.current, r.points, r.color);
        }
        // Suppress unused warning.
        void colored;
        return;
      }

      const stops = r.gradient ?? ROUTE_GRADIENTS.pickupToDropoff;
      const segments = buildGradientSegments(r.points, stops, 40);
      segments.forEach((seg) => {
        L.polyline(
          [
            [seg.points[0].lat, seg.points[0].lng],
            [seg.points[1].lat, seg.points[1].lng],
          ],
          {
            color: seg.color,
            // 6 matches the solid-color path above and GoogleMap's
            // gradient weight so both providers paint at the same width.
            weight: 6,
            opacity: 1,
            // Round caps mean adjacent segments overlap with no hairline
            // gap, so the gradient reads as one continuous stroke.
            lineCap: 'round',
            lineJoin: 'round',
          },
        ).addTo(routesLayerRef.current);
      });
    });
  }, [routes, mapReady]);

  // Tile theme switch — swap the basemap tile layer when the prop changes.
  // Removing the old layer + adding a new one is cheaper than recreating
  // the whole map and keeps the user's pan/zoom intact across themes.
  useEffect(() => {
    if (!mapInstanceRef.current || !tileLayerRef.current) return;
    const L = (window as any).L;
    if (!L) return;
    const theme = TILE_THEMES[tileTheme] ?? TILE_THEMES.standard;
    mapInstanceRef.current.removeLayer(tileLayerRef.current);
    tileLayerRef.current = L.tileLayer(theme.url, {
      attribution: theme.attribution,
      maxZoom: 19,
      noWrap: true,
    }).addTo(mapInstanceRef.current);
    // Keep the tile layer at the very bottom so polygons / routes / markers
    // stay above the basemap regardless of when they were added.
    tileLayerRef.current.bringToBack?.();
  }, [tileTheme]);

  // Heatmap support — Leaflet.heat is loaded on demand from CDN the first
  // time a non-empty `heatmapPoints` prop arrives, then reused.
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    const L = (window as any).L;
    if (!L) return;
    const points = heatmapPoints.map((p) => [p.lat, p.lng, p.weight ?? 0.6] as [number, number, number]);

    const apply = () => {
      if (!mapInstanceRef.current) return;
      if (heatLayerRef.current) {
        mapInstanceRef.current.removeLayer(heatLayerRef.current);
        heatLayerRef.current = null;
      }
      if (points.length === 0) return;
      heatLayerRef.current = L.heatLayer(points, { radius: 32, blur: 22, maxZoom: 14 }).addTo(mapInstanceRef.current);
    };

    if (typeof L.heatLayer === 'function') {
      apply();
      return;
    }
    if (heatLoadedRef.current) return;
    heatLoadedRef.current = true;
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet.heat@0.2.0/dist/leaflet-heat.js';
    script.setAttribute('data-routeit-leaflet-heat', '1');
    script.onload = () => apply();
    document.head.appendChild(script);
  }, [heatmapPoints, mapReady]);

  // Polygon overlays — clear and redraw on prop change. Polygons are small
  // (typically 1–3 service-area shapes) so the cost of full rebuild is
  // negligible compared to wiring up id-keyed reuse.
  useEffect(() => {
    if (!mapInstanceRef.current || !polygonsLayerRef.current) return;
    const L = (window as any).L;
    if (!L) return;
    polygonsLayerRef.current.clearLayers();
    polygons.forEach((p) => {
      const latlngs = p.rings.map((ring) => ring.map((pt) => [pt.lat, pt.lng]));
      const color = p.color || '#2548AB';
      L.polygon(latlngs, {
        color,
        weight: p.weight ?? 2,
        opacity: 0.85,
        fillColor: color,
        fillOpacity: p.fillOpacity ?? 0.12,
        dashArray: p.dashed ? '6 6' : undefined,
        interactive: false,
      }).addTo(polygonsLayerRef.current);
    });
  }, [polygons, mapReady]);

  if (!leafletLoaded) {
    return (
      <div className={`flex items-center justify-center bg-gray-100 ${className || ''}`} style={style}>
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-gray-300 border-t-[#2548AB] rounded-full animate-spin mx-auto mb-2" />
          <p className="text-xs text-gray-500 font-medium">Loading map...</p>
        </div>
      </div>
    );
  }

  const centerPinColor = centerPin
    ? ('color' in centerPin && centerPin.color) || MARKER_COLORS[centerPin.type] || MARKER_COLORS.default
    : null;
  const centerPinBranch = centerPin && centerPin.type === 'branch'
    ? {
        avatar: centerPin.avatar ?? null,
        fallbackText: centerPin.fallbackText ?? 'B',
        badge: centerPin.badge ?? null,
        size: centerPin.size ?? 'md',
      }
    : null;

  return (
    <div className={`relative ${className || ''}`} style={{ minHeight: 300, height: '100%', ...style }}>
      <div ref={mapRef} className="absolute inset-0" />
      {centerPin && centerPinColor && (
        <MapCenterPinOverlay color={centerPinColor} isPanning={isPanning} branch={centerPinBranch} />
      )}
    </div>
  );
};

export default LeafletMap;
