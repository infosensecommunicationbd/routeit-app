import React from 'react';
import {
  type ApiProduct,
  type ApiProductVariant,
} from '../../../../services/inventory';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { emptyVariant } from './productForm/variantRow';
import { useProductForm } from './productForm/useProductForm';
import { ProductNameField } from './productForm/ProductNameField';
import { ProductFieldsSection } from './productForm/ProductFieldsSection';
import { VariantCard } from './productForm/VariantCard';
import { BarcodeScannerModal } from './productForm/BarcodeScannerModal';

interface Props {
  mode: 'create' | 'edit';
  product?: ApiProduct;
  onClose: () => void;
  /** Receives the saved product row so callers can act on it (e.g. the
   *  order wizard auto-adds it to the order). */
  onSaved: (saved?: ApiProduct) => void;
  /** Optional callback the parent uses to switch from this dialog to
   *  the StockAdjustDialog with a specific variant pre-selected. The
   *  parent is expected to close this dialog and open the stock-adjust
   *  dialog (the two never need to be open simultaneously). */
  onRequestAdjustStock?: (variant: ApiProductVariant) => void;
}

export const ProductFormDialog: React.FC<Props> = ({ mode, product, onClose, onSaved, onRequestAdjustStock }) => {
  const {
    activeLocation,
    branches,
    name, setName,
    description, setDescription,
    categoryId,
    images, handleImageFiles, removeImage, makePrimary, previewUrls,
    uploadVariantImage, uploadingVariantKey,
    isActive, setIsActive,
    attributes,
    attributeValueIds, setAttributeValueIds,
    variants, setVariants,
    hasVariants,
    categories,
    showAdvancedFor,
    isSubmitting,
    error,
    creatingCategory, setCreatingCategory,
    newCategoryName, setNewCategoryName,
    savingCategory,
    isUploadingImage,
    fileInputRef,
    pendingSimpleDrop, setPendingSimpleDrop,
    scanningVariantKey, setScanningVariantKey,
    handleBarcodeDetected,
    skuSeed,
    generateSku,
    weightUnits,
    lengthUnits,
    handleCategoryChange,
    handleCreateCategory,
    collapseToSimple,
    handleModeChange,
    visibleVariants,
    updateVariant,
    removeVariant,
    duplicateVariant,
    toggleAdvanced,
    handleSubmit,
  } = useProductForm({ mode, product, onSaved });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">
            {mode === 'create' ? 'Add product' : `Edit ${product?.name}`}
          </h2>
          <button onClick={onClose} className="rounded-md p-1 text-slate-400 hover:bg-slate-100">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>
            )}

            {/* 1 — name first */}
            <ProductNameField name={name} setName={setName} />

            {/* 2 — price, quantity & dimensions (per variant) */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  {hasVariants ? 'Variants' : 'Product details'}
                </h3>
                <div className="flex items-center gap-2">
                  {/* Segmented mode toggle. Stored as `hasVariants`
                      boolean; the renderer below hides the
                      multi-variant chrome when this is false. */}
                  <div className="inline-flex rounded-md border border-slate-300 bg-slate-50 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => handleModeChange(false)}
                      className={`rounded px-2.5 py-1 font-medium transition-colors ${
                        !hasVariants ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      Simple
                    </button>
                    <button
                      type="button"
                      onClick={() => handleModeChange(true)}
                      className={`rounded px-2.5 py-1 font-medium transition-colors ${
                        hasVariants ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      Multiple variants
                    </button>
                  </div>
                  {hasVariants && (
                    <button
                      type="button"
                      onClick={() => setVariants(v => [...v, emptyVariant()])}
                      className="rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50"
                    >
                      <span aria-hidden="true">+</span> <span>Add variant</span>
                    </button>
                  )}
                </div>
              </div>
              <p className="mb-3 text-xs text-slate-500">
                {hasVariants
                  ? 'Each variant gets its own price, stock, and SKU. Use this for products that come in sizes, colors, or other modifiers.'
                  : 'A single price, stock count, and SKU. Switch to “Multiple variants” if this product has sizes, colors, or other modifiers.'}
              </p>

              <div className="space-y-3">
                {variants.map((v) => {
                  if (v._delete) return null;
                  // Dimensions default OPEN — the order wizard's package
                  // weight/size auto-calculation reads these, so they must
                  // be visible without hunting for a toggle. The set now
                  // tracks rows the merchant explicitly collapsed.
                  const advanced = !showAdvancedFor.has(v.key);
                  return (
                    <VariantCard
                      key={v.key}
                      v={v}
                      advanced={advanced}
                      onUploadImage={uploadVariantImage}
                      uploadingImageKey={uploadingVariantKey}
                      hasVariants={hasVariants}
                      product={product}
                      activeLocation={activeLocation}
                      branches={branches}
                      onRequestAdjustStock={onRequestAdjustStock}
                      visibleVariants={visibleVariants}
                      weightUnits={weightUnits}
                      lengthUnits={lengthUnits}
                      attributes={attributes}
                      updateVariant={updateVariant}
                      removeVariant={removeVariant}
                      duplicateVariant={duplicateVariant}
                      toggleAdvanced={toggleAdvanced}
                      onScanBarcode={setScanningVariantKey}
                      onGenerateSku={skuSeed ? generateSku : undefined}
                    />
                  );
                })}
              </div>
            </div>

            {/* 3 — description, category, images & visibility */}
            <ProductFieldsSection
              creatingCategory={creatingCategory}
              setCreatingCategory={setCreatingCategory}
              newCategoryName={newCategoryName}
              setNewCategoryName={setNewCategoryName}
              handleCreateCategory={handleCreateCategory}
              savingCategory={savingCategory}
              categoryId={categoryId}
              handleCategoryChange={handleCategoryChange}
              categories={categories}
              images={images}
              previewUrls={previewUrls}
              fileInputRef={fileInputRef}
              handleImageFiles={handleImageFiles}
              removeImage={removeImage}
              makePrimary={makePrimary}
              isUploadingImage={isUploadingImage}
              description={description}
              setDescription={setDescription}
              attributes={attributes}
              attributeValueIds={attributeValueIds}
              setAttributeValueIds={setAttributeValueIds}
              isActive={isActive}
              setIsActive={setIsActive}
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-[#2548AB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1e3d8f] disabled:opacity-50"
            >
              {isSubmitting ? 'Saving…' : mode === 'create' ? 'Create product' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>

      <ConfirmDialog
        open={pendingSimpleDrop !== null}
        title="Switch to a simple product?"
        message={pendingSimpleDrop
          ? `Switching to a simple product will discard ${pendingSimpleDrop} additional variant${pendingSimpleDrop === 1 ? '' : 's'}.`
          : undefined}
        confirmLabel="Discard variants"
        variant="danger"
        onConfirm={() => { collapseToSimple(); setPendingSimpleDrop(null); }}
        onCancel={() => setPendingSimpleDrop(null)}
      />

      <BarcodeScannerModal
        open={scanningVariantKey !== null}
        onClose={() => setScanningVariantKey(null)}
        onDetected={handleBarcodeDetected}
      />
    </div>
  );
};
