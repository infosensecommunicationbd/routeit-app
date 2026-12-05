/**
 * ShippingLabel — public entry point.
 *
 * The implementation lives under `./shippingLabel/` so each concern (view-model
 * converters, print pipeline, preview renderer, constants, styles) is in its own
 * focused module. This file is intentionally a thin barrel so the existing import
 * paths in OrdersView, OrderDetailPage, CreateLabel, LabelGenerator, and Invoice
 * keep working unchanged.
 */

// View-model type — re-exported so callers can keep importing it from
// `./ShippingLabel` (e.g. `type ShippingLabelData`).
export type { ShippingLabelData } from './shippingLabel/types';

// Data converters — adapters from API shapes into the canonical view-model,
// plus field-formatting helpers (date, destination zone, currency alias).
export {
  apiLabelToLabelData,
  formatLabelDate,
  parseDestinationZone,
  formatCodAmount,
} from './shippingLabel/converters';

// Print pipeline — opens a print window with one or more labels.
export { printShippingLabels } from './shippingLabel/printing';

// Visual surface — on-screen preview.
export { ShippingLabel } from './shippingLabel/components/LabelPreview';
