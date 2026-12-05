import type { AdjustStockPayload, ApiStockMovement } from '../../../../services/inventory';

/**
 * Undo for stock movements.
 *
 * The movement ledger is append-only — a movement is never edited or
 * deleted — so "undo" means journaling the exact opposite movement and
 * saying so in its note. These helpers decide which movements may be
 * reversed and build the adjust payload that does it.
 *
 * Four kinds are excluded:
 * - `transferred` movements are two-sided (one row per branch leg,
 *   written by the transfer service); reversing a single leg would
 *   strand the other. The merchant reverses a transfer by transferring
 *   back, which is also clearer in the history.
 * - A reversal itself (reason `Reversal`) can't be reversed — that
 *   would be a double-negative nobody can follow. To undo a reversal,
 *   make a normal adjustment.
 * - A movement written by an order (sold when it was placed, returned
 *   when it was cancelled or failed) is undone where it was made: cancel
 *   the order, or send it out again. The order keeps count of what it
 *   holds, and a reversal by hand would leave it saying one thing and
 *   the shelf another.
 * - The same for goods received against a purchase order: the purchase
 *   order records what arrived, so the correction belongs there or in
 *   an ordinary adjustment with its own reason.
 */
export function canReverseMovement(movement: ApiStockMovement): boolean {
  if (movement.type === 'transferred') return false;
  if (movement.reason === 'Reversal') return false;
  if (movement.order_id != null) return false;
  if (movement.purchase_order_id != null) return false;
  if (movement.quantity_delta === 0) return false;
  return true;
}

export function buildReversalPayload(movement: ApiStockMovement): AdjustStockPayload {
  const signed = movement.quantity_delta > 0
    ? `+${movement.quantity_delta}`
    : String(movement.quantity_delta);
  return {
    delta: -movement.quantity_delta,
    type: 'adjusted',
    reason: 'Reversal',
    notes: `Reversal of movement #${movement.id} (${movement.type} ${signed}${movement.reason ? `, ${movement.reason}` : ''})`,
    location_id: movement.location_id ?? null,
  };
}
