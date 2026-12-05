import React from 'react';
import InlineLoader from '../../../../../components/common/InlineLoader';

interface ImportingOverlayProps {
  rowCount: number;
}

const ImportingOverlay: React.FC<ImportingOverlayProps> = ({ rowCount }) => (
  <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
    <InlineLoader message={`Importing ${rowCount} row${rowCount === 1 ? '' : 's'}…`} />
  </div>
);

export default ImportingOverlay;
