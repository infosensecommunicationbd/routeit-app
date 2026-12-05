/**
 * Implementation of the `MapRenderer` interface (see
 * `components/common/MapContainer.tsx`). When changing this file, ensure
 * the equivalent change lands in the sibling renderer
 * (`./LeafletMap.tsx`) and run `docs/MAP_PARITY_CHECK.md`.
 *
 * Provider-specific notes (acknowledged divergences forced by the
 * Google Maps JS API; the Leaflet sibling carries the matching
 * counter-notes):
 *   - Dashed routes use a single `google.maps.Polyline` with
 *     `strokeOpacity: 0` plus a repeating `CIRCLE` symbol at 12 px
 *     intervals. Google polylines render with flat ends and expose no
 *     `linejoin` option, so the old "thin connector + dots" rendering
 *     read as a solid diagonal cutting through the map at continental
 *     zoom. Dots-only restores the unmistakable walking / approximate
 *     pattern at every zoom level.
 *   - Gradient routes collapse to the destination colour as a single
 *     solid stroke. 40 short interpolated segments would otherwise show
 *     visible notches at every joint (no `lineJoin`), reading as a
 *     stippled line rather than a smooth gradient. Visual continuity
 *     wins; the gradient effect is sacrificed.
 *   - Dark mode is a JSON style array (`DARK_BASEMAP_STYLES`) applied to
 *     the roadmap basemap; Satellite swaps to `MapTypeId.HYBRID` with no
 *     JSON style (Google ignores `styles` on satellite imagery).
 *   - Live traffic is overlaid via `google.maps.TrafficLayer` when
 *     `showTraffic` is set — Leaflet has no equivalent and silently
 *     ignores the prop.
 *   - Heatmaps use the `visualization` library bundled with the initial
 *     Google Maps script load (see `googleMapsLoader.ts`).
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { pickupPinHtml, dropoffPinHtml, driverPinHtml, branchPinHtml, routeStepPinHtml, PIN_DIMENSIONS } from '../MapPins';
import type { MapContainerProps, MapMarker } from '../MapContainer';
import { MARKER_COLORS, createFallbackMarkerSvg } from './markerVisuals';
import MapCenterPinOverlay from './MapCenterPinOverlay';
import { loadGoogleMaps } from './googleMapsLoader';
import { useGoogleMapsApiKey } from '../../../services/mapProviderStore';
import { ROUTE_GRADIENTS } from '../../../utils/routeGradient';

/**
 * Google Maps renderer.
 *
 * Mirrors the feature set of the OSM/Leaflet renderer one-for-one:
 *
 *   • Tile rendering via Google's roadmap tiles, with the live
 *     `google.maps.TrafficLayer` overlaid so jams/congestion show up in
 *     red/yellow/green just like the user expects from Google Maps proper.
 *   • Markers re-using the shared HTML pin factories (pickupPinHtml,
 *     dropoffPinHtml, driverPinHtml) via OverlayView so the visual
 *     language matches Leaflet pixel-for-pixel.
 *   • Driver markers smoothly interpolate between positions (800 ms
 *     ease-out tween) for a real-time tracking feel at our 5 s polling
 *     cadence.
 *   • Routes drawn as a thick white casing + colored polyline, with the
 *     dashed walking-connector style for off-road dropoffs.
 *   • fitBounds, onMoveEnd, onMapClick, onMarkerClick, interactive,
 *     centerPin — all behave identically to the Leaflet renderer.
 *
 * The Google Maps JS API key comes from the centralised
 * `useGoogleMapsApiKey` hook (admin override → VITE_GOOGLE_MAPS_API_KEY).
 * When no key is configured we surface a friendly placeholder instead of
 * silently falling back to OSM.
 */

// Push the basemap deep into the background so the route line and any live
// overlays (traffic, driver pins) read as the foreground. Landscape, parks,
// roads and water all get aggressive saturation cuts and lightness lifts;
// POI labels are hidden because they clutter without adding value to a
// dispatch / preview map. The traffic layer, when enabled, paints its own
// tiles on top of these and isn't affected by Map styles.
const MUTED_BASEMAP_STYLES: Array<Record<string, unknown>> = [
  {
    featureType: 'landscape.natural',
    elementType: 'geometry.fill',
    stylers: [{ saturation: -70 }, { lightness: 25 }],
  },
  {
    featureType: 'landscape.natural.terrain',
    elementType: 'geometry.fill',
    stylers: [{ saturation: -70 }, { lightness: 25 }],
  },
  {
    featureType: 'landscape.man_made',
    elementType: 'geometry.fill',
    stylers: [{ saturation: -55 }, { lightness: 18 }],
  },
  {
    featureType: 'poi.park',
    elementType: 'geometry.fill',
    stylers: [{ saturation: -65 }, { lightness: 30 }],
  },
  {
    featureType: 'poi',
    elementType: 'labels',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'poi.business',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry.fill',
    stylers: [{ saturation: -35 }, { lightness: 12 }],
  },
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ saturation: -35 }, { lightness: 18 }],
  },
  {
    featureType: 'road',
    elementType: 'labels.icon',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'transit',
    stylers: [{ visibility: 'simplified' }, { saturation: -40 }],
  },
];

// Build an HTMLElement from a static HTML string so we can hand it to
// AdvancedMarkerElement / OverlayView. We always wrap in a positioning
// div so the icon's tip / centre lands at the lat/lng without us having
// to fight the marker library's anchor model.
const htmlToElement = (html: string, anchorX: number, anchorY: number, width: number, height: number): HTMLElement => {
  const wrapper = document.createElement('div');
  wrapper.style.position = 'absolute';
  wrapper.style.transform = `translate(${-anchorX}px, ${-anchorY}px)`;
  wrapper.style.width = `${width}px`;
  wrapper.style.height = `${height}px`;
  wrapper.style.willChange = 'transform';
  wrapper.style.pointerEvents = 'auto';
  wrapper.innerHTML = html;
  return wrapper;
};

// Generic teardrop fallback — wraps the SVG data URI used by Leaflet so
// warehouse / ad-hoc markers look identical across renderers.
const fallbackHtml = (color: string, label?: string): string =>
  `<img src="${createFallbackMarkerSvg(color, label)}" style="display:block;width:100%;height:100%" alt="" />`;

// Wrap a pin's HTML in a translucent red dashed pulsing ring when the
// marker is flagged with `warning: true` (e.g. dropoff outside the
// merchant's delivery zone). Keyframes are injected once via the same
// `data-routeit-pulse` style block that Leaflet uses, so both renderers
// share a single CSS source.
const wrapPinWithWarning = (pinHtml: string, warning: boolean | undefined): string => {
  if (!warning) return pinHtml;
  return (
    `<div style="position:relative;width:100%;height:100%">` +
    `<div class="routeit-warning-ring" aria-hidden="true"></div>` +
    pinHtml +
    `</div>`
  );
};

interface MarkerEntry {
  /** OverlayView instance (we use a custom OverlayView so HTML pins line up exactly). */
  overlay: any;
  /** Current rendered lat/lng — updated by the animation tween, not the prop. */
  lat: number;
  lng: number;
  /** Last marker definition we rendered for this id, used to detect icon-only updates. */
  marker: MapMarker;
  /** Active tween animation handle, if any. */
  animation: number | null;
  /** Click handler we added to the wrapper div, so we can detach it on update. */
  clickHandler: ((event: Event) => void) | null;
  /** Pointer-event handlers for marker dragging. Detached on update. */
  dragHandlers: {
    pointerDown: (event: PointerEvent) => void;
    pointerMove: (event: PointerEvent) => void;
    pointerUp: (event: PointerEvent) => void;
  } | null;
}

class HtmlOverlay {
  /**
   * Minimal `google.maps.OverlayView` subclass. Instances are constructed
   * lazily inside the React effect so the prototype chain to
   * `google.maps.OverlayView` exists by the time we `new` it.
   */
  static factory(google: any) {
    return class extends google.OverlayView {
      private container: HTMLElement;
      private position: any;

      constructor(container: HTMLElement, position: any) {
        super();
        this.container = container;
        this.position = position;
      }

      onAdd() {
        const panes = this.getPanes();
        if (panes) panes.overlayMouseTarget.appendChild(this.container);
      }

      draw() {
        const projection = this.getProjection();
        if (!projection) return;
        const point = projection.fromLatLngToDivPixel(this.position);
        if (!point) return;
        // The container's own translate offsets it back by (anchorX, anchorY)
        // so the lat/lng lands at the pin tip, not the top-left corner.
        this.container.style.left = `${point.x}px`;
        this.container.style.top = `${point.y}px`;
      }

      onRemove() {
        if (this.container.parentNode) {
          this.container.parentNode.removeChild(this.container);
        }
      }

      setPosition(position: any) {
        this.position = position;
        this.draw();
      }

      getElement() {
        return this.container;
      }

      replaceContent(html: string) {
        this.container.innerHTML = html;
      }
    };
  }
}

// ---------------------------------------------------------------------------
// Heatmap overlay
//
// Google removed `visualization.HeatmapLayer` in Maps JS API v3.65, so the
// driver-supply heatmap is rendered here with the same simpleheat algorithm
// Leaflet.heat uses on the Leaflet provider: a soft radial brush stamped per
// point (alpha accumulates where points overlap), then the accumulated alpha
// is colorized through a 256-step gradient. Same radius/blur/gradient as
// LeafletMap so both providers look identical.
// ---------------------------------------------------------------------------

const HEATMAP_RADIUS = 32;
const HEATMAP_BLUR = 22;

// Matches Leaflet.heat's default gradient (blue → cyan → lime → yellow → red).
const HEATMAP_GRADIENT: Array<[number, string]> = [
  [0.4, '#0000ff'],
  [0.6, '#00ffff'],
  [0.7, '#00ff00'],
  [0.8, '#ffff00'],
  [1.0, '#ff0000'],
];

type HeatPoint = { lat: number; lng: number; weight: number };

/** 256×1 colour ramp; index by accumulated alpha (0–255) to get an RGB triple. */
function buildHeatmapRamp(): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createLinearGradient(0, 0, 0, 256);
  for (const [stop, color] of HEATMAP_GRADIENT) gradient.addColorStop(stop, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1, 256);
  return ctx.getImageData(0, 0, 1, 256).data;
}

/** Pre-rendered soft circular brush (black core, blurred edge via shadow). */
function buildHeatmapBrush(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const r2 = HEATMAP_RADIUS + HEATMAP_BLUR;
  canvas.width = canvas.height = r2 * 2;
  const ctx = canvas.getContext('2d')!;
  // Draw the disc off-canvas and let the (blurred) shadow paint the brush on
  // canvas — the simpleheat trick for a soft falloff without per-pixel math.
  ctx.shadowOffsetX = ctx.shadowOffsetY = r2 * 2;
  ctx.shadowBlur = HEATMAP_BLUR;
  ctx.shadowColor = 'black';
  ctx.beginPath();
  ctx.arc(-r2, -r2, HEATMAP_RADIUS, 0, Math.PI * 2, true);
  ctx.closePath();
  ctx.fill();
  return canvas;
}

/**
 * Builds a canvas-backed `google.maps.OverlayView` subclass that renders a
 * heatmap. Constructed lazily inside the React effect (like HtmlOverlay) so
 * `google.maps.OverlayView` exists by the time we subclass it.
 */
function heatmapOverlayFactory(google: any) {
  const ramp = buildHeatmapRamp();
  const brush = buildHeatmapBrush();
  const r2 = HEATMAP_RADIUS + HEATMAP_BLUR;

  return class extends google.OverlayView {
    private canvas: HTMLCanvasElement | null = null;
    private data: HeatPoint[] = [];

    setData(points: HeatPoint[]) {
      this.data = points;
      this.draw();
    }

    onAdd() {
      const canvas = document.createElement('canvas');
      canvas.style.position = 'absolute';
      canvas.style.pointerEvents = 'none';
      this.canvas = canvas;
      const panes = this.getPanes();
      // overlayLayer sits above the basemap but below markers/pins.
      if (panes) panes.overlayLayer.appendChild(canvas);
    }

    draw() {
      const canvas = this.canvas;
      const projection = this.getProjection?.();
      const map = this.getMap?.();
      if (!canvas || !projection || !map) return;
      const bounds = map.getBounds?.();
      if (!bounds) return;
      const ne = projection.fromLatLngToDivPixel(bounds.getNorthEast());
      const sw = projection.fromLatLngToDivPixel(bounds.getSouthWest());
      if (!ne || !sw) return;

      const left = Math.min(sw.x, ne.x);
      const top = Math.min(ne.y, sw.y);
      const width = Math.ceil(Math.abs(ne.x - sw.x));
      const height = Math.ceil(Math.abs(sw.y - ne.y));
      if (width < 1 || height < 1) return;

      canvas.style.left = `${left}px`;
      canvas.style.top = `${top}px`;
      // Assigning width/height also clears the canvas; only do it on resize so
      // a same-size redraw can clearRect (cheaper) instead.
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      if (this.data.length === 0) return;

      for (const p of this.data) {
        const px = projection.fromLatLngToDivPixel(new google.LatLng(p.lat, p.lng));
        if (!px) continue;
        const x = px.x - left;
        const y = px.y - top;
        // Skip brushes whose footprint can't touch the viewport.
        if (x < -r2 || y < -r2 || x > width + r2 || y > height + r2) continue;
        ctx.globalAlpha = Math.min(Math.max(p.weight, 0.05), 1);
        ctx.drawImage(brush, x - r2, y - r2);
      }
      ctx.globalAlpha = 1;

      const image = ctx.getImageData(0, 0, width, height);
      const pixels = image.data;
      for (let i = 0, len = pixels.length; i < len; i += 4) {
        const j = pixels[i + 3] * 4; // accumulated alpha → ramp index
        if (j) {
          pixels[i] = ramp[j];
          pixels[i + 1] = ramp[j + 1];
          pixels[i + 2] = ramp[j + 2];
        }
      }
      ctx.putImageData(image, 0, 0);
    }

    onRemove() {
      if (this.canvas?.parentNode) this.canvas.parentNode.removeChild(this.canvas);
      this.canvas = null;
    }
  };
}

/**
 * Attach pointer-driven drag handlers to a Google OverlayView wrapper.
 * Google's OverlayView doesn't expose marker.draggable like AdvancedMarker —
 * we listen for pointerdown on the wrapper, then track pointermove on the
 * window, projecting screen pixels back to lat/lng via the overlay's
 * `MapCanvasProjection`. On release we fire the marker's `onDragEnd` so the
 * parent can reverse-geocode + update its source state. The map's own pan
 * gesture is suppressed for the duration of the drag (`gestureHandling`
 * toggle) so users don't accidentally pan the basemap while moving a pin.
 */
function attachDragHandlers(
  element: HTMLElement,
  entry: MarkerEntry,
  googleMaps: any,
  mapInstance: any,
): MarkerEntry['dragHandlers'] {
  let isDragging = false;
  let prevGesture: string | undefined;

  const projectPoint = (clientX: number, clientY: number): { lat: number; lng: number } | null => {
    const projection = entry.overlay.getProjection?.();
    if (!projection) return null;
    const mapDiv = mapInstance.getDiv() as HTMLElement;
    const rect = mapDiv.getBoundingClientRect();
    const point = new googleMaps.Point(clientX - rect.left, clientY - rect.top);
    const latLng = projection.fromContainerPixelToLatLng(point);
    if (!latLng) return null;
    return { lat: latLng.lat(), lng: latLng.lng() };
  };

  const pointerDown = (event: PointerEvent) => {
    isDragging = true;
    element.setPointerCapture?.(event.pointerId);
    prevGesture = mapInstance.get('gestureHandling');
    mapInstance.setOptions({ gestureHandling: 'none' });
    element.style.cursor = 'grabbing';
    event.stopPropagation();
    event.preventDefault();
  };
  const pointerMove = (event: PointerEvent) => {
    if (!isDragging) return;
    const point = projectPoint(event.clientX, event.clientY);
    if (!point) return;
    entry.lat = point.lat;
    entry.lng = point.lng;
    entry.overlay.setPosition(new googleMaps.LatLng(point.lat, point.lng));
  };
  const pointerUp = (event: PointerEvent) => {
    if (!isDragging) return;
    isDragging = false;
    element.releasePointerCapture?.(event.pointerId);
    mapInstance.setOptions({ gestureHandling: prevGesture ?? 'greedy' });
    element.style.cursor = '';
    const point = projectPoint(event.clientX, event.clientY);
    if (point) {
      entry.lat = point.lat;
      entry.lng = point.lng;
      entry.overlay.setPosition(new googleMaps.LatLng(point.lat, point.lng));
      entry.marker.onDragEnd?.(point);
    }
  };

  element.style.cursor = 'grab';
  element.addEventListener('pointerdown', pointerDown);
  window.addEventListener('pointermove', pointerMove);
  window.addEventListener('pointerup', pointerUp);

  return { pointerDown, pointerMove, pointerUp };
}

// Dark JSON style for Google Maps. Builds on the muted base palette but
// flips the canvas colours to reads of "dark mode for night ops" — water,
// landscape, roads and labels all switch to dark slate / muted gray.
const DARK_BASEMAP_STYLES: Array<Record<string, unknown>> = [
  { elementType: 'geometry', stylers: [{ color: '#1f2937' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#94a3b8' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0f172a' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0f172a' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#475569' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#374151' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#9ca3af' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#4b5563' }] },
  { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#1e293b' }] },
  { featureType: 'transit', stylers: [{ visibility: 'simplified' }] },
];

const GoogleMap: React.FC<MapContainerProps> = ({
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
  showTraffic = false,
}) => {
  const apiKey = useGoogleMapsApiKey();
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const trafficLayerRef = useRef<any>(null);
  const overlayClassRef = useRef<any>(null);
  const markerInstancesRef = useRef<Record<string, MarkerEntry>>({});
  const polylinesRef = useRef<any[]>([]);
  const polygonsRef = useRef<any[]>([]);
  const heatmapLayerRef = useRef<any>(null);
  const heatmapClassRef = useRef<any>(null);
  const onMoveEndRef = useRef(onMoveEnd);
  const onMapClickRef = useRef(onMapClick);
  const onMarkerClickRef = useRef(onMarkerClick);
  const idleListenerRef = useRef<any>(null);
  const moveStartListenerRef = useRef<any>(null);
  const clickListenerRef = useRef<any>(null);
  const [googleMaps, setGoogleMaps] = useState<any | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isPanning, setIsPanning] = useState(false);

  useEffect(() => { onMoveEndRef.current = onMoveEnd; }, [onMoveEnd]);
  useEffect(() => { onMapClickRef.current = onMapClick; }, [onMapClick]);
  useEffect(() => { onMarkerClickRef.current = onMarkerClick; }, [onMarkerClick]);

  // Load the Google Maps JS API once we have a key. Re-runs only on key
  // change — `loadGoogleMaps` is idempotent within a page so multiple maps
  // on the same screen all share a single script tag.
  useEffect(() => {
    // Same pulse keyframes the Leaflet renderer injects — registered once,
    // shared across every map on the page. Keep this block byte-for-byte
    // identical to the Leaflet sibling so a Google-only page still gets
    // the animated warning ring for out-of-zone pins.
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
    if (!apiKey) {
      // MapContainer swaps to OpenStreetMap before a keyless Google map can
      // mount, so this is only reachable from a direct mount. The wording is
      // for whoever is looking at the map — a customer or a driver as often
      // as a merchant — so it names no setting they cannot reach.
      setLoadError('Google Maps is not set up yet.');
      return;
    }
    let cancelled = false;
    setLoadError(null);
    loadGoogleMaps(apiKey)
      .then((maps) => {
        if (cancelled) return;
        overlayClassRef.current = HtmlOverlay.factory(maps);
        setGoogleMaps(maps);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err?.message || 'Failed to load Google Maps');
      });
    return () => { cancelled = true; };
  }, [apiKey]);

  // Initialise the map once the API is ready.
  useEffect(() => {
    if (!googleMaps || !mapRef.current || mapInstanceRef.current) return;

    const map = new googleMaps.Map(mapRef.current, {
      center: { lat: center.lat, lng: center.lng },
      zoom,
      disableDefaultUI: !interactive,
      gestureHandling: interactive ? 'greedy' : 'none',
      keyboardShortcuts: interactive,
      clickableIcons: false,
      // We render our own zoom +/- chips in MapShell (mid-right edge),
      // so Google's native zoom control is suppressed to avoid the
      // duplicate stack that landed under the GPS button on the
      // bottom-right corner.
      zoomControl: false,
      streetViewControl: false,
      mapTypeControl: false,
      fullscreenControl: false,
      // Suppress the rotate/tilt compass that Google can drop in the
      // bottom-right corner — we render every map nav button as a single
      // column in MapShell so the chrome stays on one edge.
      rotateControl: false,
      panControl: false,
      scaleControl: false,
      draggable: interactive,
      scrollwheel: interactive,
      disableDoubleClickZoom: !interactive,
      mapTypeId:
        tileTheme === 'satellite' ? googleMaps.MapTypeId.HYBRID : googleMaps.MapTypeId.ROADMAP,
      styles:
        tileTheme === 'satellite'
          ? []
          : tileTheme === 'dark'
            ? DARK_BASEMAP_STYLES
            : MUTED_BASEMAP_STYLES,
      // Lock the camera to a single world copy. Without this Google
      // tiles wrap horizontally past the antimeridian — the same
      // lat/lng marker then renders at multiple x positions, so a
      // single driver can appear two or three times across the
      // viewport, AND continents (e.g. Europe/Asia) appear on both
      // edges of a wide viewport at world zoom. `strictBounds: true`
      // keeps the user from panning into mirrored worlds; `minZoom: 4`
      // makes the world tile pyramid 4096 px wide at the lowest zoom,
      // which fully fills any dashboard viewport we ship to (up to ~4K)
      // so the map can never become smaller than the container — the
      // visual "drag the map 360° in a loop" symptom even with the
      // restriction set. minZoom 2/3 left empty space on wider screens
      // that Google then auto-filled with wrapped world copies.
      restriction: {
        latLngBounds: { north: 85, south: -85, west: -180, east: 180 },
        strictBounds: true,
      },
      minZoom: 4,
      maxZoom: 19,
    });

    mapInstanceRef.current = map;

    // movestart / moveend equivalents — Google fires `dragstart`+`zoom_changed`
    // for the start, and `idle` once the camera settles.
    moveStartListenerRef.current = map.addListener('dragstart', () => setIsPanning(true));
    idleListenerRef.current = map.addListener('idle', () => {
      setIsPanning(false);
      const c = map.getCenter();
      if (c) {
        onMoveEndRef.current?.({ lat: c.lat(), lng: c.lng() });
      }
    });

    if (interactive) {
      clickListenerRef.current = map.addListener('click', (event: any) => {
        if (event && event.latLng) {
          onMapClickRef.current?.({ lat: event.latLng.lat(), lng: event.latLng.lng() });
        }
      });
    }

    return () => {
      moveStartListenerRef.current?.remove?.();
      idleListenerRef.current?.remove?.();
      clickListenerRef.current?.remove?.();
      // Clear out any remaining markers / polylines / traffic layer.
      const entries: MarkerEntry[] = Object.values(markerInstancesRef.current);
      entries.forEach((entry) => {
        if (entry.animation) cancelAnimationFrame(entry.animation);
        entry.overlay.setMap?.(null);
      });
      markerInstancesRef.current = {};
      polylinesRef.current.forEach((line) => line.setMap?.(null));
      polylinesRef.current = [];
      polygonsRef.current.forEach((poly) => poly.setMap?.(null));
      polygonsRef.current = [];
      trafficLayerRef.current?.setMap?.(null);
      trafficLayerRef.current = null;
      heatmapLayerRef.current?.setMap?.(null);
      heatmapLayerRef.current = null;
      mapInstanceRef.current = null;
    };
  }, [googleMaps]);

  // Update centre/zoom from props — but only when the *prop value*
  // actually changed since last apply, not whenever the effect re-runs
  // (mirrors the LeafletMap guard). Without this, every parent
  // re-render that recomputed `center` (even with the same value) would
  // re-call setZoom and snap the user's manual zoom back to the prop.
  // Pan-only changes use panTo() to preserve the user's current zoom.
  const lastAppliedViewRef = useRef<{ lat: number; lng: number; zoom: number } | null>(null);
  useEffect(() => {
    if (!mapInstanceRef.current || !googleMaps) return;

    const last = lastAppliedViewRef.current;
    const centerChanged = !last
      || Math.abs(last.lat - center.lat) > 1e-6
      || Math.abs(last.lng - center.lng) > 1e-6;
    const zoomChanged = !last || last.zoom !== zoom;

    if (!centerChanged && !zoomChanged) return;

    // When fitBounds is active the parent's `center`/`zoom` props are
    // a fallback; fitBounds (in the dedicated effect below) owns the
    // framing. We still honour explicit ZOOM changes here so the
    // user-driven +/- chips work — without this branch the manual
    // zoom override propagated up from MapShell silently dropped on
    // the floor whenever the wizard had a non-empty fitBounds set
    // (which is most of the route/options/review steps).
    const fitActive = !!fitBounds && fitBounds.length >= 2;
    if (fitActive) {
      if (zoomChanged) {
        mapInstanceRef.current.setZoom(zoom);
        lastAppliedViewRef.current = { lat: center.lat, lng: center.lng, zoom };
      }
      return;
    }

    if (centerChanged && zoomChanged) {
      mapInstanceRef.current.setCenter({ lat: center.lat, lng: center.lng });
      mapInstanceRef.current.setZoom(zoom);
    } else if (centerChanged) {
      // Pan only — preserve the user's current zoom level.
      mapInstanceRef.current.panTo({ lat: center.lat, lng: center.lng });
    } else {
      mapInstanceRef.current.setZoom(zoom);
    }

    lastAppliedViewRef.current = { lat: center.lat, lng: center.lng, zoom };
  }, [center.lat, center.lng, zoom, googleMaps, fitBounds]);

  // Live traffic layer — Google's tile-based congestion overlay. The
  // overlay is created/destroyed in response to the `showTraffic` prop so
  // the merchant can flip the layer on and off via the Map layers panel
  // without remounting the map. Skipped on non-interactive embeds and in
  // pin-placement mode (the reds and oranges visually fight with the
  // pickup / dropoff cue).
  useEffect(() => {
    if (!mapInstanceRef.current || !googleMaps) return;
    const wantTraffic = showTraffic && interactive && !centerPin;
    if (wantTraffic && !trafficLayerRef.current) {
      const traffic = new googleMaps.TrafficLayer();
      traffic.setMap(mapInstanceRef.current);
      trafficLayerRef.current = traffic;
    } else if (!wantTraffic && trafficLayerRef.current) {
      trafficLayerRef.current.setMap(null);
      trafficLayerRef.current = null;
    }
  }, [showTraffic, interactive, centerPin, googleMaps]);

  // Fit bounds — only when the *set of points* genuinely changes.
  // Without this guard, every parent re-render that produces a new
  // fitBounds array (e.g. the 3 s driver-position poll, status-bar
  // recomputes) would re-fire fitBounds() and snap the user's manual
  // zoom/pan back to the framed view. Hash the bounds points (rounded
  // to ~1 m) and compare against the last applied hash so steady-state
  // polls are a no-op; selecting a different delivery still re-frames
  // because the hash changes.
  const lastFittedHashRef = useRef<string | null>(null);
  useEffect(() => {
    if (!mapInstanceRef.current || !googleMaps) return;
    if (!fitBounds || fitBounds.length < 2) return;
    // `recenterNonce` is folded into the hash so a parent that bumps it (e.g.
    // "Navigate to pickup") forces a re-fit to the same points even after the
    // user panned away — while steady-state polls (same nonce + points) stay a
    // no-op.
    const hash = `${recenterNonce ?? ''}|` + fitBounds.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join('|');
    if (lastFittedHashRef.current === hash) return;
    const bounds = new googleMaps.LatLngBounds();
    fitBounds.forEach((p) => bounds.extend({ lat: p.lat, lng: p.lng }));
    // Padding mirrors Leaflet's `[50, 50]` so the visible area lines up.
    mapInstanceRef.current.fitBounds(bounds, 50);
    // Cap the auto-zoom on both ends. Upper bound (15) stops a tight
    // cluster from zooming past street level. Lower bound (6) stops the
    // camera from dropping into a continental "random ocean" view when
    // two points are accidentally far apart — the user sees a regional
    // map of one endpoint instead of an unusable globe shot.
    googleMaps.event.addListenerOnce(mapInstanceRef.current, 'idle', () => {
      const z = mapInstanceRef.current.getZoom();
      if (z > 15) mapInstanceRef.current.setZoom(15);
      else if (z < 6) mapInstanceRef.current.setZoom(6);
    });
    lastFittedHashRef.current = hash;
  }, [fitBounds, googleMaps, recenterNonce]);

  // Helper: turn a MapMarker into an absolutely-positioned wrapper element
  // whose internal HTML is one of our shared pin factories. Stable
  // dimensions per type so the OverlayView positioning doesn't wobble when
  // the icon swaps (e.g. driver heading tick).
  const renderPinElement = (m: MapMarker): HTMLElement => {
    if (m.type === 'driver') {
      // Photo mode engages whenever the marker carries an avatar URL —
      // driverPinHtml shows the photo with a small vehicle badge; markers
      // without a photo keep the rotating vehicle-icon look. Same rule on
      // every surface and both renderers.
      const html = driverPinHtml({
        vehicleType: m.vehicleType ?? 'car',
        heading: typeof m.heading === 'number' ? m.heading : null,
        status: m.driverStatus ?? null,
        pulse: !!m.pulse,
        dimmed: !!m.dimmed,
        avatar: m.avatar ?? null,
        fallbackText: m.label ?? null,
        caption: m.caption ?? null,
      });
      return htmlToElement(
        html,
        PIN_DIMENSIONS.driver.anchorX,
        PIN_DIMENSIONS.driver.anchorY,
        PIN_DIMENSIONS.driver.width,
        PIN_DIMENSIONS.driver.height,
      );
    }
    if (m.type === 'pickup') {
      const html = wrapPinWithWarning(pickupPinHtml({ avatar: m.avatar, fallbackText: 'P', caption: m.caption ?? null }), m.warning);
      return htmlToElement(
        html,
        PIN_DIMENSIONS.pickup.anchorX,
        PIN_DIMENSIONS.pickup.anchorY,
        PIN_DIMENSIONS.pickup.width,
        PIN_DIMENSIONS.pickup.height,
      );
    }
    if (m.type === 'dropoff') {
      const html = wrapPinWithWarning(dropoffPinHtml({ avatar: m.avatar, fallbackText: m.label || 'E', caption: m.caption ?? null }), m.warning);
      return htmlToElement(
        html,
        PIN_DIMENSIONS.dropoff.anchorX,
        PIN_DIMENSIONS.dropoff.anchorY,
        PIN_DIMENSIONS.dropoff.width,
        PIN_DIMENSIONS.dropoff.height,
      );
    }
    if (m.type === 'branch') {
      const dims = m.size === 'sm' ? PIN_DIMENSIONS.branchSm : PIN_DIMENSIONS.branch;
      const html = branchPinHtml({
        avatar: m.avatar,
        fallbackText: m.label || 'B',
        badge: m.badge ?? null,
        size: m.size ?? 'md',
      });
      return htmlToElement(html, dims.anchorX, dims.anchorY, dims.width, dims.height);
    }
    if (m.type === 'route-step') {
      const dims = PIN_DIMENSIONS.routeStep;
      const html = routeStepPinHtml({ badge: m.badge ?? m.label ?? '1', color: m.color });
      const element = htmlToElement(html, dims.anchorX, dims.anchorY, dims.width, dims.height);
      element.style.zIndex = '40';
      return element;
    }
    if (m.type === 'user-location') {
      // "You are here" — Google-style blue dot with a translucent
      // pulsing halo. Anchored at the centre (not the bottom like a
      // teardrop) so the dot lands exactly on the resolved GPS coords.
      // Re-uses the shared `.routeit-pulse` class registered once at
      // module mount so we don't inject another keyframes block.
      const html = `
        <div style="position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;">
          <span class="routeit-pulse" style="position:absolute;width:36px;height:36px;border-radius:9999px;background:rgba(37,72,171,0.35);"></span>
          <span style="position:relative;width:18px;height:18px;border-radius:9999px;background:#2548AB;border:3px solid #ffffff;box-shadow:0 1px 4px rgba(0,0,0,0.35);"></span>
        </div>
      `;
      return htmlToElement(html, 24, 24, 48, 48);
    }
    const color = m.color || MARKER_COLORS[m.type || 'default'] || MARKER_COLORS.default;
    return htmlToElement(
      fallbackHtml(color, m.label),
      PIN_DIMENSIONS.pickup.anchorX,
      PIN_DIMENSIONS.pickup.anchorY,
      PIN_DIMENSIONS.pickup.width,
      PIN_DIMENSIONS.pickup.height,
    );
  };

  // Markers — diff against the previous render and tween driver positions.
  useEffect(() => {
    if (!mapInstanceRef.current || !googleMaps || !overlayClassRef.current) return;

    const OverlayClass = overlayClassRef.current;
    const existing = markerInstancesRef.current;
    const seen = new Set<string>();

    markers.forEach((m) => {
      seen.add(m.id);
      const prior = existing[m.id];

      if (prior) {
        // Smooth tween driver markers between previous and incoming lat/lng.
        // Other marker types snap (no animation cost) — pickup/dropoff don't
        // move at runtime in any of our flows.
        const fromLat = prior.lat;
        const fromLng = prior.lng;
        const toLat = m.lat;
        const toLng = m.lng;

        if (fromLat !== toLat || fromLng !== toLng) {
          if (prior.animation) {
            cancelAnimationFrame(prior.animation);
            prior.animation = null;
          }
          const duration = m.type === 'driver' ? 800 : 0;
          if (duration === 0) {
            prior.lat = toLat;
            prior.lng = toLng;
            prior.overlay.setPosition(new googleMaps.LatLng(toLat, toLng));
          } else {
            const startTs = performance.now();
            const step = (now: number) => {
              const t = Math.min(1, (now - startTs) / duration);
              const eased = 1 - Math.pow(1 - t, 3);
              const lat = fromLat + (toLat - fromLat) * eased;
              const lng = fromLng + (toLng - fromLng) * eased;
              prior.lat = lat;
              prior.lng = lng;
              prior.overlay.setPosition(new googleMaps.LatLng(lat, lng));
              if (t < 1) {
                prior.animation = requestAnimationFrame(step);
              } else {
                prior.animation = null;
              }
            };
            prior.animation = requestAnimationFrame(step);
          }
        }

        // Refresh the icon HTML if vehicle / status / heading / label changed.
        const newElement = renderPinElement(m);
        const old = prior.overlay.getElement();
        // Swap children rather than the wrapper itself so the OverlayView's
        // positioning offsets stay attached to the same DOM node.
        old.innerHTML = newElement.innerHTML;
        old.style.transform = newElement.style.transform;
        old.style.width = newElement.style.width;
        old.style.height = newElement.style.height;
        old.style.zIndex = newElement.style.zIndex;

        // Re-attach the click handler if a click target was set.
        if (prior.clickHandler) {
          old.removeEventListener('click', prior.clickHandler);
          prior.clickHandler = null;
        }
        if (onMarkerClickRef.current) {
          const handler = () => onMarkerClickRef.current?.(m);
          old.addEventListener('click', handler);
          prior.clickHandler = handler;
        }

        // Re-attach drag handlers if draggable / onDragEnd changed. Detach
        // the previous set first so we don't accumulate listeners across
        // re-renders.
        if (prior.dragHandlers) {
          old.removeEventListener('pointerdown', prior.dragHandlers.pointerDown);
          window.removeEventListener('pointermove', prior.dragHandlers.pointerMove);
          window.removeEventListener('pointerup', prior.dragHandlers.pointerUp);
          prior.dragHandlers = null;
        }
        if (m.draggable && m.onDragEnd) {
          prior.dragHandlers = attachDragHandlers(
            old,
            prior,
            googleMaps,
            mapInstanceRef.current,
          );
        }

        prior.marker = m;
      } else {
        const element = renderPinElement(m);
        const overlay = new OverlayClass(element, new googleMaps.LatLng(m.lat, m.lng));
        overlay.setMap(mapInstanceRef.current);
        const entry: MarkerEntry = {
          overlay,
          lat: m.lat,
          lng: m.lng,
          marker: m,
          animation: null,
          clickHandler: null,
          dragHandlers: null,
        };
        if (onMarkerClickRef.current) {
          const handler = () => onMarkerClickRef.current?.(m);
          element.addEventListener('click', handler);
          entry.clickHandler = handler;
        }
        if (m.draggable && m.onDragEnd) {
          entry.dragHandlers = attachDragHandlers(
            element,
            entry,
            googleMaps,
            mapInstanceRef.current,
          );
        }
        existing[m.id] = entry;
      }
    });

    Object.keys(existing).forEach((id) => {
      if (!seen.has(id)) {
        const entry = existing[id];
        if (entry.animation) cancelAnimationFrame(entry.animation);
        const el = entry.overlay.getElement?.();
        if (entry.clickHandler && el) {
          el.removeEventListener('click', entry.clickHandler);
        }
        if (entry.dragHandlers && el) {
          el.removeEventListener('pointerdown', entry.dragHandlers.pointerDown);
          window.removeEventListener('pointermove', entry.dragHandlers.pointerMove);
          window.removeEventListener('pointerup', entry.dragHandlers.pointerUp);
        }
        entry.overlay.setMap?.(null);
        delete existing[id];
      }
    });
  }, [markers, googleMaps]);

  // Routes — clear and redraw. Polylines are cheap; the array is small
  // (typically driver→pickup + pickup→dropoff, so 1–4 lines).
  useEffect(() => {
    if (!mapInstanceRef.current || !googleMaps) return;

    polylinesRef.current.forEach((line) => line.setMap(null));
    polylinesRef.current = [];

    routes.forEach((r) => {
      const path = r.points.map((p) => ({ lat: p.lat, lng: p.lng }));
      if (r.dashed) {
        // Dashed approximation — used for pin-to-pin walking connectors
        // and for haversine fallbacks when neither Directions nor OSRM
        // could road-snap a leg. The previous render layered a faint
        // 35 %-opacity base stroke under repeating dots, but at
        // continental zoom (cross-state routes) the base stroke read as
        // a solid diagonal line cutting through the map — the merchant
        // can no longer tell the difference between an approximate
        // fallback and a real road. We now render *only* the repeating
        // dots so the line is unmistakably a "walking / approximate"
        // pattern at every zoom level. The dots use `strokeOpacity: 0`
        // on the host polyline so the connecting hairline disappears,
        // and `repeat: '12px'` keeps them visually spaced without
        // bunching on long routes.
        const color = r.color || r.gradient?.to || '#2548AB';
        const dotSymbol = {
          path: googleMaps.SymbolPath.CIRCLE,
          fillOpacity: 1,
          fillColor: color,
          strokeColor: '#FFFFFF',
          strokeWeight: 1,
          strokeOpacity: 1,
          scale: 2.2,
        };
        const dots = new googleMaps.Polyline({
          path,
          strokeOpacity: 0,
          icons: [{ icon: dotSymbol, offset: '0', repeat: '12px' }],
          map: mapInstanceRef.current,
        });
        polylinesRef.current.push(dots);
        return;
      }

      // Layered-stroke routes opt out of the white casing so a thinner
      // top route sits directly on a wider bottom one (the user's
      // "gray halo around the blue line where they overlap" effect).
      const explicitWeight = typeof r.weight === 'number' ? r.weight : null;

      if (explicitWeight === null) {
        // White casing — single continuous polyline underneath. Wider than
        // the coloured stroke so the route reads cleanly on top of busy
        // overlays like Google's traffic tiles.
        const casing = new googleMaps.Polyline({
          path,
          strokeColor: '#FFFFFF',
          strokeOpacity: 0.95,
          strokeWeight: 10,
          map: mapInstanceRef.current,
        });
        polylinesRef.current.push(casing);
      }

      // Built-in directional arrows. Google ships a SymbolPath for the
      // forward-closed arrow and lets us repeat it along the polyline
      // at a fractional interval, which scales with line length and
      // works at every zoom level without manual screen-space math.
      const arrowIcons = r.arrows
        ? [{
            icon: {
              path: googleMaps.SymbolPath.FORWARD_CLOSED_ARROW,
              scale: 3,
              strokeColor: '#FFFFFF',
              strokeWeight: 1.2,
              fillColor: r.color || r.gradient?.to || '#2548AB',
              fillOpacity: 1,
            },
            offset: '12%',
            repeat: '25%',
          }]
        : undefined;

      if (r.color) {
        const colored = new googleMaps.Polyline({
          path,
          strokeColor: r.color,
          strokeOpacity: 1,
          strokeWeight: explicitWeight ?? 6,
          map: mapInstanceRef.current,
          ...(arrowIcons ? { icons: arrowIcons } : {}),
        });
        polylinesRef.current.push(colored);
        return;
      }

      // Gradient route. Google Maps Polylines render with flat ends and
      // expose no linejoin option, so 40 short interpolated segments leave
      // visible notches at every joint — the line reads as a stippled
      // dotted stroke instead of a smooth gradient. Render the whole leg
      // as one continuous polyline using the gradient's destination colour
      // (matching the pin we're flowing into). The smooth-gradient effect
      // is sacrificed; visual continuity wins.
      const stops = r.gradient ?? ROUTE_GRADIENTS.pickupToDropoff;
      const colored = new googleMaps.Polyline({
        path,
        strokeColor: stops.to,
        strokeOpacity: 1,
        strokeWeight: 6,
        map: mapInstanceRef.current,
      });
      polylinesRef.current.push(colored);
    });
  }, [routes, googleMaps]);

  // Tile theme switch — Standard / Dark / Satellite. The Google JS API
  // exposes mapTypeId for the basemap and `styles` for JSON theming. We
  // pair them so Standard / Dark stay on roadmap (with our muted/dark
  // JSON), and Satellite falls back to hybrid (no JSON style applies on
  // satellite imagery).
  useEffect(() => {
    if (!mapInstanceRef.current || !googleMaps) return;
    const desiredType =
      tileTheme === 'satellite' ? googleMaps.MapTypeId.HYBRID : googleMaps.MapTypeId.ROADMAP;
    mapInstanceRef.current.setMapTypeId(desiredType);
    mapInstanceRef.current.setOptions({
      styles:
        tileTheme === 'satellite'
          ? []
          : tileTheme === 'dark'
            ? DARK_BASEMAP_STYLES
            : MUTED_BASEMAP_STYLES,
    });
  }, [tileTheme, googleMaps]);

  // Heatmap support — our own canvas OverlayView (HeatmapOverlay). Google
  // deleted `visualization.HeatmapLayer` in Maps JS API v3.65, so we draw the
  // driver-supply heatmap ourselves with the same simpleheat look as Leaflet.
  // A single overlay instance is created on first run and reused; only its
  // data changes on subsequent prop updates, and Google re-invokes draw() on
  // every pan/zoom for us.
  useEffect(() => {
    if (!mapInstanceRef.current || !googleMaps) return;
    if (!heatmapClassRef.current) {
      heatmapClassRef.current = heatmapOverlayFactory(googleMaps);
    }
    if (!heatmapLayerRef.current) {
      heatmapLayerRef.current = new heatmapClassRef.current();
      heatmapLayerRef.current.setMap(mapInstanceRef.current);
    }
    const points: HeatPoint[] = heatmapPoints.map((p) => ({
      lat: p.lat,
      lng: p.lng,
      weight: p.weight ?? 0.6,
    }));
    heatmapLayerRef.current.setData(points);
  }, [heatmapPoints, googleMaps]);

  // Polygon overlays — clear and redraw on prop change.
  useEffect(() => {
    if (!mapInstanceRef.current || !googleMaps) return;
    polygonsRef.current.forEach((poly) => poly.setMap(null));
    polygonsRef.current = [];
    polygons.forEach((p) => {
      const paths = p.rings.map((ring) => ring.map((pt) => ({ lat: pt.lat, lng: pt.lng })));
      const color = p.color || '#2548AB';
      const polygon = new googleMaps.Polygon({
        paths,
        strokeColor: color,
        strokeOpacity: 0.85,
        strokeWeight: p.weight ?? 2,
        fillColor: color,
        fillOpacity: p.fillOpacity ?? 0.12,
        clickable: false,
        map: mapInstanceRef.current,
      });
      polygonsRef.current.push(polygon);
    });
  }, [polygons, googleMaps]);

  const centerPinColor = useMemo(() => {
    if (!centerPin) return null;
    return ('color' in centerPin && centerPin.color) || MARKER_COLORS[centerPin.type] || MARKER_COLORS.default;
  }, [centerPin]);

  const centerPinBranch = useMemo(() => {
    if (!centerPin || centerPin.type !== 'branch') return null;
    return {
      avatar: centerPin.avatar ?? null,
      fallbackText: centerPin.fallbackText ?? 'B',
      badge: centerPin.badge ?? null,
      size: centerPin.size ?? ('md' as const),
    };
  }, [centerPin]);

  if (loadError) {
    return (
      <div className={`flex items-center justify-center bg-gray-50 ${className || ''}`} style={style}>
        <div className="max-w-xs text-center px-4">
          <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-amber-600">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m0 3.75h.008v.008H12v-.008zM12 3a9 9 0 100 18 9 9 0 000-18z" />
            </svg>
          </div>
          <p className="text-xs font-semibold text-gray-700">Google Maps not available</p>
          <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">{loadError}</p>
        </div>
      </div>
    );
  }

  if (!googleMaps) {
    return (
      <div className={`flex items-center justify-center bg-gray-100 ${className || ''}`} style={style}>
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-gray-300 border-t-[#2548AB] rounded-full animate-spin mx-auto mb-2" />
          <p className="text-xs text-gray-500 font-medium">Loading Google Maps...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative ${className || ''}`} style={{ minHeight: 300, height: '100%', ...style }}>
      <div ref={mapRef} className="absolute inset-0" />
      {centerPin && centerPinColor && (
        <MapCenterPinOverlay color={centerPinColor} isPanning={isPanning} branch={centerPinBranch} />
      )}
    </div>
  );
};

export default GoogleMap;
