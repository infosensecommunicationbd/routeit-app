import React from 'react';
import { type ApiProductAttribute, type ApiProductCategory } from '../../../../../services/inventory';
import { AttributePicker } from './AttributePicker';

interface ProductFieldsSectionProps {
  creatingCategory: boolean;
  setCreatingCategory: React.Dispatch<React.SetStateAction<boolean>>;
  newCategoryName: string;
  setNewCategoryName: React.Dispatch<React.SetStateAction<string>>;
  handleCreateCategory: () => Promise<void>;
  savingCategory: boolean;
  categoryId: number | null;
  handleCategoryChange: (value: string) => void;
  categories: ApiProductCategory[];
  images: string[];
  previewUrls: string[];
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  handleImageFiles: (files: File[]) => Promise<void>;
  removeImage: (index: number) => void;
  makePrimary: (index: number) => void;
  isUploadingImage: boolean;
  description: string;
  setDescription: React.Dispatch<React.SetStateAction<string>>;
  isActive: boolean;
  setIsActive: React.Dispatch<React.SetStateAction<boolean>>;
  /** The tenant's active descriptive attributes (Color / Size / Flavour). */
  attributes: ApiProductAttribute[];
  /** Attribute value ids on the product as a whole. */
  attributeValueIds: number[];
  setAttributeValueIds: React.Dispatch<React.SetStateAction<number[]>>;
}

/** Trailing product-level block: description, image drop-zone/gallery,
 *  category (with inline "+ Add new category"), and the product-wide
 *  active toggle. Rendered AFTER the pricing/dimensions details —
 *  the name field is `ProductNameField` at the top of the dialog. */
export const ProductFieldsSection: React.FC<ProductFieldsSectionProps> = ({
  creatingCategory,
  setCreatingCategory,
  newCategoryName,
  setNewCategoryName,
  handleCreateCategory,
  savingCategory,
  categoryId,
  handleCategoryChange,
  categories,
  images,
  previewUrls,
  fileInputRef,
  handleImageFiles,
  removeImage,
  makePrimary,
  isUploadingImage,
  description,
  setDescription,
  isActive,
  setIsActive,
  attributes,
  attributeValueIds,
  setAttributeValueIds,
}) => {
  const [isDragging, setIsDragging] = React.useState(false);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'));
    if (files.length) void handleImageFiles(files);
  };

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="md:col-span-2">
        <label className="block text-xs font-medium text-slate-700">Description</label>
        <textarea
          value={description}
          onChange={e => setDescription(e.target.value)}
          rows={2}
          placeholder="Optional — shown to customers in the product picker"
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
      </div>

      {/* Image drop-zone + gallery. First image is the primary (shown in
          lists and order pickers); click a non-primary thumbnail to
          promote it. */}
      <div className="md:col-span-2">
        <label className="block text-xs font-medium text-slate-700">Product images</label>
        <div
          onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={onDrop}
          className={`mt-1 rounded-xl border border-dashed p-3 transition-colors ${
            isDragging ? 'border-blue-400 bg-blue-50/60' : 'border-slate-300 bg-slate-50/60'
          }`}
        >
          {previewUrls.length === 0 ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploadingImage}
              className="flex w-full flex-col items-center justify-center gap-1.5 rounded-lg py-6 text-slate-500 hover:text-blue-600 disabled:opacity-50"
            >
              {isUploadingImage ? (
                <span className="text-sm">Uploading…</span>
              ) : (
                <>
                  <svg className="h-7 w-7 text-slate-400" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5V18a2.25 2.25 0 002.25 2.25h13.5A2.25 2.25 0 0021 18v-1.5M16.5 7.5L12 3m0 0L7.5 7.5M12 3v13.5" />
                  </svg>
                  <span className="text-sm font-medium">Click to upload, or drag photos here</span>
                  <span className="text-xs text-slate-400">Optional · <span data-no-sentence-case="true">JPG, PNG, WebP or GIF</span> · up to 8 images · 5 MB each</span>
                </>
              )}
            </button>
          ) : (
            <>
              <div className="flex flex-wrap items-start gap-2">
                {previewUrls.map((url, i) => (
                  <div key={`${images[i]}-${i}`} className="group relative">
                    <button
                      type="button"
                      onClick={() => i > 0 && makePrimary(i)}
                      title={i === 0 ? 'Primary image' : 'Make primary'}
                      className={`block h-20 w-20 overflow-hidden rounded-lg border object-cover ${i === 0 ? 'border-blue-400 ring-1 ring-blue-400' : 'border-slate-200 hover:border-blue-300'}`}
                    >
                      <img src={url} alt={`Product image ${i + 1}`} className="h-full w-full object-cover" />
                    </button>
                    {i === 0 && (
                      <span className="absolute bottom-0.5 left-0.5 rounded bg-blue-600/90 px-1 py-px text-[9px] font-semibold uppercase tracking-wide text-white">Primary</span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeImage(i)}
                      aria-label={`Remove image ${i + 1}`}
                      className="absolute -right-1.5 -top-1.5 hidden h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-white shadow group-hover:flex"
                    >
                      <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                  </div>
                ))}
                {images.length < 8 && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingImage}
                    className="flex h-20 w-20 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 bg-white text-slate-400 hover:border-blue-300 hover:text-blue-500 disabled:opacity-50"
                  >
                    {isUploadingImage ? (
                      <span className="text-[10px]">Uploading…</span>
                    ) : (
                      <>
                        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v16m8-8H4" />
                        </svg>
                        <span className="text-[10px] font-medium">Add more</span>
                      </>
                    )}
                  </button>
                )}
              </div>
              <p className="mt-2 text-xs text-slate-400">The first photo is the primary — click another to promote it. Drag & drop to add more.</p>
            </>
          )}
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          multiple
          className="hidden"
          onChange={e => {
            const files = Array.from(e.target.files ?? []);
            if (files.length) void handleImageFiles(files);
            e.target.value = '';
          }}
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700">Category</label>
        {creatingCategory ? (
          <div className="mt-1 flex gap-1">
            <input
              type="text"
              value={newCategoryName}
              onChange={e => setNewCategoryName(e.target.value)}
              placeholder="New category name"
              autoFocus
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              onKeyDown={e => {
                if (e.key === 'Enter') { e.preventDefault(); handleCreateCategory(); }
                if (e.key === 'Escape') { setCreatingCategory(false); setNewCategoryName(''); }
              }}
            />
            <button
              type="button"
              onClick={handleCreateCategory}
              disabled={savingCategory || !newCategoryName.trim()}
              className="rounded-lg bg-[#2548AB] px-3 text-sm font-medium text-white hover:bg-[#1e3d8f] disabled:opacity-50"
            >
              {savingCategory ? '…' : 'Add'}
            </button>
            <button
              type="button"
              onClick={() => { setCreatingCategory(false); setNewCategoryName(''); }}
              className="rounded-lg px-2 text-sm text-slate-500 hover:bg-slate-100"
            >
              ✕
            </button>
          </div>
        ) : (
          <select
            value={categoryId ?? ''}
            onChange={e => handleCategoryChange(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="">None</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            <option value="__add__">Add new category…</option>
          </select>
        )}
      </div>

      {/* Attributes describe the product as a whole; a variant can carry its
          own on its card. Hidden entirely when the merchant hasn't defined
          any — an empty section is just noise on every product form. */}
      {attributes.length > 0 && (
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-slate-700">Attributes</label>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Optional — what this product is. Manage the list under Inventory → Manage attributes.
          </p>
          <div className="mt-2 rounded-xl border border-slate-200 p-3">
            <AttributePicker
              attributes={attributes}
              selectedIds={attributeValueIds}
              onChange={setAttributeValueIds}
            />
          </div>
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-slate-700">Visibility</label>
        <label className="mt-1 flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-300 px-3 py-2">
          <span>
            <span className="block text-sm font-medium text-slate-800">Active</span>
            <span className="block text-xs text-slate-500">Visible in pickers and order flows</span>
          </span>
          <input
            type="checkbox"
            checked={isActive}
            onChange={e => setIsActive(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
        </label>
      </div>
    </div>
  );
};
