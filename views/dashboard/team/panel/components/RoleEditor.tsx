import React, { useState } from 'react';
import type { PermissionCatalogEntry, RoleSummary } from '../../../../../services/team';
import { INPUT_CLASS, LABEL_CLASS } from '../constants';
import PermissionEditor from './PermissionEditor';
import RequiredMark from '../../../../../components/common/RequiredMark';

interface RoleEditorProps {
  mode: 'create' | 'edit';
  catalog: PermissionCatalogEntry[];
  role?: RoleSummary;
  initial: { name: string; description: string; permissions: string[] };
  onCancel: () => void;
  onSave: (form: { name: string; description: string; permissions: string[] }) => Promise<void> | void;
}

const RoleEditor: React.FC<RoleEditorProps> = ({ mode, catalog, role, initial, onCancel, onSave }) => {
  const [name, setName] = useState(initial.name);
  const [description, setDescription] = useState(initial.description);
  const [granted, setGranted] = useState<Set<string>>(() => new Set(initial.permissions));
  const [isSaving, setIsSaving] = useState(false);

  const trimmedName = name.trim();
  const canSubmit = trimmedName.length > 0 && !isSaving;

  const lockedName = mode === 'edit';
  const canEditName = mode === 'create';

  const togglePermission = (perm: string) => {
    setGranted((prev) => {
      const next = new Set(prev);
      if (next.has(perm)) next.delete(perm);
      else next.add(perm);
      return next;
    });
  };

  const toggleAllInGroup = (group: string, currentlyAll: boolean) => {
    const groupPerms = catalog.filter((p) => p.group === group).map((p) => p.name);
    setGranted((prev) => {
      const next = new Set(prev);
      groupPerms.forEach((p) => {
        if (currentlyAll) next.delete(p);
        else next.add(p);
      });
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setIsSaving(true);
    try {
      await onSave({ name: trimmedName, description, permissions: Array.from(granted) });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-[#2548AB]/30 ring-2 ring-[#2548AB]/10 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
        <div>
          <h4 className="text-[14px] font-bold text-gray-900">
            {mode === 'create' ? 'Create role' : `Edit ${role?.label}`}
          </h4>
          {lockedName && role?.is_system && (
            <p className="text-[11px] text-gray-500 mt-0.5">System role, name is locked, but you can adjust the description and permissions.</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onCancel} className="px-3 py-1.5 text-[12px] font-semibold text-gray-600 hover:text-gray-800">
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className="px-3.5 py-1.5 bg-[#2548AB] text-white text-[12px] font-semibold rounded-lg hover:bg-[#1e3d8f] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
      <div className="px-6 py-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={LABEL_CLASS}>Name<RequiredMark /></label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. warehouse_manager"
              className={INPUT_CLASS + (canEditName ? '' : ' bg-gray-50 text-gray-500')}
              disabled={!canEditName}
              required
            />
            <p className="text-[10px] text-gray-400 mt-1">
              Lowercase, words separated by underscores. Used internally, display label auto-generates.
            </p>
          </div>
          <div>
            <label className={LABEL_CLASS}>Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What this role does"
              className={INPUT_CLASS}
              maxLength={255}
            />
          </div>
        </div>
        <div>
          <label className={LABEL_CLASS}>Permissions</label>
          <PermissionEditor catalog={catalog} granted={granted} onToggle={togglePermission} onToggleGroup={toggleAllInGroup} />
        </div>
      </div>
    </form>
  );
};

export default RoleEditor;
