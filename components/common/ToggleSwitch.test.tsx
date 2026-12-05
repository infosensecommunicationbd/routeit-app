import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ToggleSwitch from './ToggleSwitch';

describe('ToggleSwitch', () => {
  it('exposes switch semantics with the current state', () => {
    render(<ToggleSwitch checked={false} onChange={() => {}} label="Auto-dispatch" />);
    const toggle = screen.getByRole('switch', { name: 'Auto-dispatch' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
  });

  it('reports the opposite state on click', () => {
    const onChange = vi.fn();
    render(<ToggleSwitch checked={false} onChange={onChange} label="Auto-dispatch" />);
    fireEvent.click(screen.getByRole('switch'));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('toggles with Enter and Space', () => {
    const onChange = vi.fn();
    render(<ToggleSwitch checked onChange={onChange} label="Auto-dispatch" />);
    const toggle = screen.getByRole('switch');
    fireEvent.keyDown(toggle, { key: 'Enter' });
    fireEvent.keyDown(toggle, { key: ' ' });
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenCalledWith(false);
  });

  it('does not fire when disabled, and leaves the tab order', () => {
    const onChange = vi.fn();
    render(<ToggleSwitch checked={false} onChange={onChange} disabled label="Auto-dispatch" />);
    const toggle = screen.getByRole('switch');
    fireEvent.click(toggle);
    fireEvent.keyDown(toggle, { key: 'Enter' });
    expect(onChange).not.toHaveBeenCalled();
    expect(toggle).toHaveAttribute('tabIndex', '-1');
  });
});
