import React, { useLayoutEffect, useRef, useState } from 'react';

/**
 * Shrinks fixed-width content (an A4 page is ~794 px wide) to fit its column
 * instead of letting it run off the right edge. Never scales up. The wrapper
 * reserves the scaled size so surrounding layout doesn't leave a gap.
 */
export const FitToWidth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return undefined;
    const measure = () => {
      const w = inner.scrollWidth;
      const h = inner.scrollHeight;
      if (!w) return;
      setSize({ w, h });
      setScale(Math.min(1, outer.clientWidth / w));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(outer);
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={outerRef} className="w-full">
      <div style={size ? { width: size.w * scale, height: size.h * scale } : undefined}>
        <div
          ref={innerRef}
          style={{ width: 'max-content', transform: `scale(${scale})`, transformOrigin: 'top left' }}
        >
          {children}
        </div>
      </div>
    </div>
  );
};

export default FitToWidth;
