import React from 'react';
import RequiredMark from '../../../../../components/common/RequiredMark';

interface ProductNameFieldProps {
  name: string;
  setName: React.Dispatch<React.SetStateAction<string>>;
}

/** Product name input — always the first field in the dialog. */
export const ProductNameField: React.FC<ProductNameFieldProps> = ({ name, setName }) => (
  <div>
    <label className="block text-xs font-medium text-slate-700">Name<RequiredMark /></label>
    <input
      type="text"
      value={name}
      onChange={e => setName(e.target.value)}
      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
      required
      autoFocus
    />
  </div>
);
