import React from 'react';
import type { SavedAddress } from '../types';
import { AddressCard } from './AddressCard';

interface AddressCardsViewProps {
  addresses: SavedAddress[];
  onOpenDetail: (addr: SavedAddress) => void;
  onOpenMapView: (addr: SavedAddress) => void;
  onSetDefault: (id: number) => void;
  onDelete: (id: number) => void;
}

// Grid mirrors the My orders OrderCardGrid so the two card surfaces share
// the same column behaviour at every breakpoint. Each tile reuses the
// existing AddressCard component.
export const AddressCardsView: React.FC<AddressCardsViewProps> = ({
  addresses,
  onOpenDetail,
  onOpenMapView,
  onSetDefault,
  onDelete,
}) => (
  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
    {addresses.map((addr) => (
      <AddressCard
        key={addr.id}
        addr={addr}
        onOpenDetail={onOpenDetail}
        onOpenMapView={onOpenMapView}
        onSetDefault={onSetDefault}
        onDelete={onDelete}
      />
    ))}
  </div>
);
