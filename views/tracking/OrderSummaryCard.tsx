import React from 'react';
import { motion } from 'framer-motion';
import { Package } from 'lucide-react';
import { formatMoney } from '../../utils/money';

interface OrderSummaryCardProps {
  items: Array<{ name: string; quantity: number; price: number }>;
  /** Tip-exclusive order total, as the payload carries it. */
  total: number;
  tipCents: number;
  currency: string | null | undefined;
  hasDriver: boolean;
  brand: string;
}

/**
 * What the customer ordered and what it costs, from the moment the order
 * exists — before delivery the formal receipt isn't available, and a lone
 * "Total" gave no way to check it. The fee line is the difference between the
 * total and the items (the payload carries no breakdown before delivery); the
 * itemised receipt still takes over once the order is delivered.
 */
export const OrderSummaryCard: React.FC<OrderSummaryCardProps> = ({ items, total, tipCents, currency, hasDriver, brand }) => {
  if (items.length === 0) return null;
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const diff = Math.round((total - subtotal) * 100) / 100;
  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.2, ease: 'easeOut' }}
      className="bg-white rounded-[20px] shadow-[0_1px_3px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.12)] p-6"
    >
      <div className="flex items-center gap-2.5 mb-4">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${brand}14`, color: brand }}>
          <Package className="w-4 h-4" strokeWidth={2.25} />
        </div>
        <h2 className="text-[14px] font-bold text-slate-900">Order summary</h2>
      </div>
      <div className="text-[13px] space-y-2 text-slate-700">
        {items.map((item, idx) => (
          <div key={idx} className="flex justify-between gap-3">
            <span className="min-w-0">{item.quantity}× <span data-no-sentence-case="true">{item.name}</span></span>
            <span className="shrink-0 font-mono text-slate-900">{formatMoney(item.price * item.quantity, currency)}</span>
          </div>
        ))}
        <div className="border-t border-slate-100 pt-3 mt-3 flex justify-between font-semibold">
          <span>Subtotal</span>
          <span className="font-mono">{formatMoney(subtotal, currency)}</span>
        </div>
        {diff > 0.005 && (
          <div className="flex justify-between text-slate-600">
            <span>Delivery fee and other charges</span>
            <span className="font-mono">{formatMoney(diff, currency)}</span>
          </div>
        )}
        {diff < -0.005 && (
          <div className="flex justify-between text-emerald-700">
            <span>Discounts and adjustments</span>
            <span className="font-mono">−{formatMoney(-diff, currency)}</span>
          </div>
        )}
        {tipCents > 0 && (
          <div className="flex justify-between text-emerald-700">
            <span>{hasDriver ? 'Driver tip' : 'Tip'}</span>
            <span className="font-mono">{formatMoney(tipCents / 100, currency)}</span>
          </div>
        )}
        <div className="flex justify-between text-[15px] font-bold text-slate-900 pt-2 border-t border-slate-100">
          <span>Total</span>
          <span className="font-mono">{formatMoney(total + tipCents / 100, currency)}</span>
        </div>
      </div>
    </motion.section>
  );
};

export default OrderSummaryCard;
