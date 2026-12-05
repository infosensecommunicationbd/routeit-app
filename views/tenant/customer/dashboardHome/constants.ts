import { ORDER_STATUS_LABELS, ORDER_STATUS_BADGE, type OrderStatus } from '../../../../services/orderStatus';

// Driven by the shared vocabulary so the customer home reads the same word +
// hue for a status as the orders list, the tracking timeline, and every other
// surface — the full 5-step lifecycle.
export const STATUS_LABELS = ORDER_STATUS_LABELS;

export const STATUS_BADGES = ORDER_STATUS_BADGE;

// The left-border accent hue is DERIVED from the canonical badge dot
// (`ORDER_STATUS_BADGE[status].dot` = `bg-<hue>-500`) so pending stays orange
// and cancelled reads red — matching every other surface instead of the
// former hand-maintained map that had drifted (cancelled was rose, pending
// was a lighter -400 shade). The border-l-* utilities are kept as LITERALS
// (not string-built from the dot class) so Tailwind's JIT scanner emits them.
const DOT_TO_BORDER: Record<string, string> = {
  'bg-orange-500': 'border-l-orange-500',
  'bg-amber-500': 'border-l-amber-500',
  'bg-violet-500': 'border-l-violet-500',
  'bg-blue-500': 'border-l-blue-500',
  'bg-emerald-500': 'border-l-emerald-500',
  'bg-rose-500': 'border-l-rose-500',
  'bg-red-500': 'border-l-red-500',
};

export const STATUS_BORDER: Record<OrderStatus, string> = Object.fromEntries(
  (Object.keys(ORDER_STATUS_BADGE) as OrderStatus[]).map((status) => [
    status,
    DOT_TO_BORDER[ORDER_STATUS_BADGE[status].dot] ?? '',
  ]),
) as Record<OrderStatus, string>;
