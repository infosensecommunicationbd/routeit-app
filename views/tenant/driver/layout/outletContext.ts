import { useOutletContext } from 'react-router-dom';

/**
 * What the driver layout tells the page it renders. `offerActive` is true while
 * a "New delivery offer" prompt is on screen, so a page that shows its own
 * overlay (the first-run tour) can step aside — an incoming offer always wins.
 */
export interface DriverOutletContext {
  offerActive: boolean;
}

const FALLBACK: DriverOutletContext = { offerActive: false };

export const useDriverOutletContext = (): DriverOutletContext =>
  useOutletContext<DriverOutletContext | undefined>() ?? FALLBACK;
