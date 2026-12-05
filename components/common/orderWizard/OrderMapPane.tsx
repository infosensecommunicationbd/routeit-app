import React from 'react';
import MapShell from '../MapShell';
// TODO(phase2): `formatCoordinateLabel` and the `useAdvancedCreateOrder` group
// types are still sourced from the merchant advancedCreate folder. When the
// customer wizard is reshaped onto this shell, lift the shared map-pane props
// into a neutral home so this shared component no longer reaches back into a
// merchant view folder. (The hook import is type-only.)
import { formatCoordinateLabel } from '../../../views/dashboard/orders/advancedCreate/helpers';
import type { useAdvancedCreateOrder } from '../../../views/dashboard/orders/advancedCreate/hooks/useAdvancedCreateOrder';

type WizardGroups = ReturnType<typeof useAdvancedCreateOrder>;

// Side-pane MapShell wiring — markers/routes/camera from the map group,
// the committed-driver status bar, and the pin-on-map selection session.
export const OrderMapPane: React.FC<{
  wizard: WizardGroups['wizard'];
  route: WizardGroups['route'];
  drivers: WizardGroups['drivers'];
  map: WizardGroups['map'];
}> = ({ wizard, route, drivers, map }) => {
  const { currentStep, mapSelectionTarget } = wizard;
  const { deliverTo } = route;
  const { driverAssignment, selectedDriverId, activeDriver, driverCoordsSource } = drivers;
  const {
    mapCenter, mapZoom, mapFitBounds,
    mapMarkersWithRouteSteps, mapRoutes, mapPolygons, heatmapPoints, legSummary,
    handleMapFlyToPick, mapFullscreen, setMapFullscreen,
    routeDistanceKm, routeEtaMinutes,
    pinSessionStart, pinDraftCenter, pinDraftAddress, pinDraftLoading, pinDraftBorrowed,
    handlePinDraftMove, confirmPinSession, cancelPinSession,
  } = map;
  return (
    <main className="relative flex-1 overflow-hidden bg-slate-100 dark:bg-slate-800">
      <MapShell
        center={mapCenter}
        zoom={mapZoom}
        fitBounds={mapFitBounds}
        markers={mapMarkersWithRouteSteps}
        routes={mapRoutes}
        polygons={mapPolygons}
        heatmapPoints={heatmapPoints}
        topLeftAction={legSummary}
        searchBar={{ onPick: handleMapFlyToPick }}
        myLocation
        onFullscreenToggle={() => setMapFullscreen((f) => !f)}
        isFullscreen={mapFullscreen}
        interactive
        statusBar={(() => {
          // The bottom strip is a "this order is ready" summary — it
          // doesn't appear until the user has actually committed to a
          // driver. Before that, no Stops / Distance / ETA either; an
          // unassigned route isn't a meaningful summary on its own.
          //
          // Driver is "committed" when:
          //   · manual mode and the user has clicked a specific driver
          //   · auto mode once the wizard has reached the Review step
          //     (the driver row is locked into the order summary there)
          const driverCommitted =
            (driverAssignment === 'manual' && !!selectedDriverId) ||
            (driverAssignment === 'auto' && currentStep.key === 'review');
          if (!driverCommitted || !activeDriver) return null;

          // Subtitle reflects which coords backed the pin so the
          // merchant knows whether they're seeing a live position from
          // the driver app or just the saved default location.
          const driverSubtitle =
            driverCoordsSource === 'live'
              ? `${activeDriver.vehicle} · ${activeDriver.distance}`
              : driverCoordsSource === 'default'
                ? `${activeDriver.vehicle} · Default location`
                : `${activeDriver.vehicle} · Location pending`;

          return {
            stops: deliverTo.length + 1,
            distanceKm: routeDistanceKm > 0 ? routeDistanceKm : undefined,
            etaMinutes: routeEtaMinutes > 0 ? routeEtaMinutes : undefined,
            driver: {
              name: activeDriver.name,
              avatar: activeDriver.avatar,
              subtitle: driverSubtitle,
            },
          };
        })()}
        pinSelection={
          mapSelectionTarget
            ? {
                type: mapSelectionTarget.type,
                title:
                  mapSelectionTarget.type === 'pickup'
                    ? 'Pinning pickup'
                    : `Pinning dropoff ${mapSelectionTarget.index + 1}`,
                // A borrowed start (the map merely opened on the store or
                // another stop) shows no address and can't be confirmed —
                // the merchant has to place the pin themselves.
                address: pinDraftBorrowed ? '' : pinDraftAddress,
                coordinatesLabel: pinDraftBorrowed
                  ? (mapSelectionTarget.type === 'pickup' ? 'Move the map to place the pickup pin' : 'Move the map to place the drop-off pin')
                  : pinDraftCenter ? formatCoordinateLabel(pinDraftCenter) : '',
                loading: pinDraftLoading,
                hasDraft: !!pinDraftCenter && !pinDraftBorrowed,
                locked: pinSessionStart,
                onMoveEnd: handlePinDraftMove,
                onConfirm: confirmPinSession,
                onCancel: cancelPinSession,
              }
            : null
        }
      />
    </main>
  );
};

export default OrderMapPane;
