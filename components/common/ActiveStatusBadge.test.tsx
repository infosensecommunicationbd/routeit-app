import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ActiveStatusBadge from './ActiveStatusBadge';

describe('ActiveStatusBadge', () => {
  it('renders "Active" with the emerald tone when active', () => {
    render(<ActiveStatusBadge active />);
    const badge = screen.getByText('Active');
    expect(badge).toBeInTheDocument();
    expect(badge.className).toContain('text-emerald-700');
  });

  it('renders "Paused" with the gray tone when not active', () => {
    render(<ActiveStatusBadge active={false} />);
    const badge = screen.getByText('Paused');
    expect(badge).toBeInTheDocument();
    expect(badge.className).toContain('text-gray-500');
  });
});
