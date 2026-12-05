export interface LabelFilters {
  status: string[];
  paymentMethod: string[];
  priority: string[];
  deliveryType: string[];
  printStatus: string[];
  /** Inclusive minimum order total. Blank string = no lower bound. Kept as a
   *  string so the controlled input keeps trailing dots / partial numbers
   *  while the merchant is typing. */
  amountMin: string;
  /** Inclusive maximum order total. Same string-semantics as `amountMin`. */
  amountMax: string;
}
