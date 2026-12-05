import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  createProduct,
  updateProduct,
  fetchUnits,
  fetchCategories,
  fetchAttributes,
  createCategory,
  uploadProductImage,
  resolveImageUrl,
  fetchNextSku,
  type ApiProduct,
  type ApiProductAttribute,
  type ApiProductCategory,
  type ApiUnit,
} from '../../../../../services/inventory';
import { useActiveBranch } from '../../../../../components/common/ActiveBranchProvider';
import { type VariantRow, emptyVariant, fromApiVariant, newKey, toVariantDraft } from './variantRow';

interface UseProductFormArgs {
  mode: 'create' | 'edit';
  product?: ApiProduct;
  /** Fired after a successful save with the server's product row (so
   *  callers can e.g. auto-add the new product to an order). */
  onSaved: (saved?: ApiProduct) => void;
}

/**
 * Owns all form state + handlers for the product create/edit dialog:
 * product-level fields, the simple/multi-variant mode switch, the
 * variant rows, category creation, image upload, and submit. The view
 * (`ProductFormDialog`) stays a thin shell over this hook.
 */
export function useProductForm({ mode, product, onSaved }: UseProductFormArgs) {
  // Opening stock lands in the active branch (null = tenant default).
  const { activeLocationId, activeLocation, locations: branches } = useActiveBranch();
  const [name, setName] = useState(product?.name ?? '');
  const [description, setDescription] = useState(product?.description ?? '');
  const [categoryId, setCategoryId] = useState<number | null>(product?.category_id ?? null);
  // Product image gallery. First entry is the primary image (the backend
  // mirrors it into `image_url`). Old single-image products arrive as a
  // one-entry `images` array from the API fallback.
  const [images, setImages] = useState<string[]>(() =>
    product?.images?.length ? product.images : (product?.image_url ? [product.image_url] : []),
  );
  const [isActive, setIsActive] = useState(product?.is_active ?? true);
  // Descriptive attributes (Color / Size / Flavour). The tenant's vocabulary
  // is loaded once; `attributeValueIds` is what this product carries.
  const [attributes, setAttributes] = useState<ApiProductAttribute[]>([]);
  const [attributeValueIds, setAttributeValueIds] = useState<number[]>(
    () => (product?.attributes ?? []).map(a => a.value_id),
  );
  const [variants, setVariants] = useState<VariantRow[]>(
    product?.variants && product.variants.length > 0
      ? product.variants.map(fromApiVariant)
      : [emptyVariant()],
  );
  // Simple vs multi-variant mode. Detected on open: if the merchant
  // saved >1 variant or named the lone variant, they're in
  // multi-variant mode. New products default to simple — that's the
  // common shape for delivery merchants (one SKU per product). The
  // backend treats both the same; this flag only changes which inputs
  // are visible.
  const [hasVariants, setHasVariants] = useState<boolean>(() => {
    if (!product) return false;
    return product.variants.length > 1 || product.variants.some(v => (v.name ?? '').trim() !== '');
  });
  const [units, setUnits] = useState<ApiUnit[]>([]);
  const [categories, setCategories] = useState<ApiProductCategory[]>([]);
  const [showAdvancedFor, setShowAdvancedFor] = useState<Set<string>>(new Set());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Inline "+ Add new category" state. Toggled on by the dropdown's
  // sentinel value; submitting calls `createCategory` and immediately
  // selects the newly-created row.
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [savingCategory, setSavingCategory] = useState(false);

  // Image upload state. Holds the upload progress flag separately from
  // form submission so the merchant can pick a file, watch it upload,
  // then continue editing.
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Number of additional variants a simple-mode switch would discard.
  // Non-null drives the discard-confirm dialog (replaces window.confirm);
  // the value is shown in the prompt copy.
  const [pendingSimpleDrop, setPendingSimpleDrop] = useState<number | null>(null);

  // Which variant row (by key) the barcode scanner is currently open for.
  // Null = scanner closed. A single BarcodeScannerModal lives at the dialog
  // level; the per-row "Scan" button sets this so the decoded value lands
  // on the right variant.
  const [scanningVariantKey, setScanningVariantKey] = useState<string | null>(null);

  // Server-provided SKU sequence seed for the "Auto" generate button and
  // the create-mode prefill (`{ prefix: 'ASD', nextInt: 7 }`). Null until
  // the fetch resolves — or stays null if it fails, in which case the
  // merchant simply types SKUs by hand and the Auto button stays hidden.
  const [skuSeed, setSkuSeed] = useState<{ prefix: string; nextInt: number } | null>(null);

  // Load units + categories once on open so the dropdowns are populated.
  useEffect(() => {
    fetchUnits()
      .then(({ units }) => setUnits(units))
      .catch(err => console.warn('Failed to load units', err));
    fetchCategories()
      .then(({ categories }) => setCategories(categories.filter(c => c.is_active && !c.archived_at)))
      .catch(err => console.warn('Failed to load categories', err));
    // Hidden/archived attributes stay off the form but remain on the
    // products already tagged with them — see ProductAttributeService.
    fetchAttributes()
      .then(({ attributes }) => setAttributes(attributes.filter(a => a.is_active && !a.archived_at)))
      .catch(err => console.warn('Failed to load attributes', err));
  }, []);

  // Seed the SKU generator from the server. On create we also prefill the
  // first (blank) variant so bulk entry starts from a ready value instead
  // of an empty box; on edit we only load the seed so the Auto button
  // works when the merchant adds a new variant. Best-effort — manual entry
  // still works if this fails.
  useEffect(() => {
    let active = true;
    fetchNextSku()
      .then(({ prefix, next_int, next_sku }) => {
        if (!active) return;
        setSkuSeed({ prefix, nextInt: next_int });
        if (mode !== 'create') return;
        setVariants(rows => {
          const first = rows[0];
          if (first && !first._delete && !first.sku.trim()) {
            const copy = [...rows];
            copy[0] = { ...first, sku: next_sku };
            return copy;
          }
          return rows;
        });
      })
      .catch(() => { /* manual entry still works */ });
    return () => { active = false; };
  }, [mode]);

  const weightUnits = useMemo(() => units.filter(u => u.kind === 'weight'), [units]);
  const lengthUnits = useMemo(() => units.filter(u => u.kind === 'length'), [units]);

  const handleCategoryChange = (value: string) => {
    if (value === '__add__') {
      setCreatingCategory(true);
      setNewCategoryName('');
      return;
    }
    setCategoryId(value === '' ? null : Number(value));
  };

  const handleCreateCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) { setError('Category name is required'); return; }
    setSavingCategory(true);
    setError(null);
    try {
      const { category } = await createCategory({ name });
      setCategories(prev => [...prev, category].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)));
      setCategoryId(category.id);
      setCreatingCategory(false);
      setNewCategoryName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create category');
    } finally {
      setSavingCategory(false);
    }
  };

  /** Gallery cap — mirrors the backend's `images|max:8` rule. */
  const MAX_PRODUCT_IMAGES = 8;

  /** Upload one or more picked files and append them to the gallery
   *  (up to the cap). Failures surface once; successful files still land. */
  const handleImageFiles = async (files: File[]) => {
    setError(null);
    setIsUploadingImage(true);
    try {
      let failed = 0;
      for (const file of files) {
        try {
          const { url } = await uploadProductImage(file);
          setImages(prev => (prev.length >= MAX_PRODUCT_IMAGES ? prev : [...prev, url]));
        } catch {
          failed += 1;
        }
      }
      if (failed > 0) setError(`${failed} image${failed === 1 ? '' : 's'} failed to upload`);
    } finally {
      setIsUploadingImage(false);
    }
  };

  const removeImage = (index: number) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  /** Move an image to the front — the first entry is the primary. */
  const makePrimary = (index: number) => {
    setImages(prev => {
      if (index <= 0 || index >= prev.length) return prev;
      return [prev[index], ...prev.filter((_, i) => i !== index)];
    });
  };

  const previewUrls = useMemo(
    () => images.map(u => resolveImageUrl(u) ?? u),
    [images],
  );

  // Per-variant optional image. One upload can run at a time; the key
  // tells the card which row shows the "Uploading…" state.
  const [uploadingVariantKey, setUploadingVariantKey] = useState<string | null>(null);
  const uploadVariantImage = async (key: string, file: File) => {
    setError(null);
    setUploadingVariantKey(key);
    try {
      const { url } = await uploadProductImage(file);
      updateVariant(key, { imageUrl: url });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploadingVariantKey(null);
    }
  };

  /**
   * Mode switch. Going simple → multi just flips the flag (the existing
   * row becomes variant #1 and the merchant can add more). Going
   * multi → simple has to handle pre-existing extra rows: if there are
   * any, prompt before discarding so a merchant who flipped the toggle
   * by accident doesn't lose their work. We also wipe `variant.name`
   * because a single-SKU product shouldn't surface "Large" or similar
   * leftover labels.
   */
  // Collapse multi-variant state down to a single simple-product row.
  // Soft-deletes any extra existing rows (those with a server id) so the
  // backend marks them inactive on save; brand-new rows are just dropped.
  const collapseToSimple = () => {
    setVariants(rows => {
      const live = rows.filter(v => !v._delete);
      const deleted = rows.filter(v => v._delete);
      const wouldDropNames = live.some(v => v.name.trim() !== '');
      const first = live[0] ?? emptyVariant();
      const toSoftDelete = live.slice(1).filter(r => r.id).map(r => ({ ...r, _delete: true }));
      return [{ ...first, name: wouldDropNames ? '' : first.name }, ...deleted, ...toSoftDelete];
    });
    setHasVariants(false);
  };

  const handleModeChange = (next: boolean) => {
    if (next === hasVariants) return;
    if (!next) {
      const liveRows = variants.filter(v => !v._delete);
      // Prompt before discarding so a merchant who flipped the toggle by
      // accident doesn't lose their work.
      if (liveRows.length > 1) {
        setPendingSimpleDrop(liveRows.length - 1);
        return;
      }
      collapseToSimple();
      return;
    }
    setHasVariants(next);
  };

  const visibleVariants = variants.filter(v => !v._delete);

  const updateVariant = (key: string, patch: Partial<VariantRow>) => {
    setVariants(rows => rows.map(r => r.key === key ? { ...r, ...patch } : r));
  };

  const removeVariant = (key: string) => {
    setVariants(rows => {
      const row = rows.find(r => r.key === key);
      if (!row) return rows;
      // If the variant has a server id we soft-delete it (server
      // marks it inactive on save). Otherwise we just drop it from
      // the local state.
      if (row.id) return rows.map(r => r.key === key ? { ...r, _delete: true } : r);
      return rows.filter(r => r.key !== key);
    });
  };

  /**
   * Copy a variant's data into a fresh row directly beneath it. Everything
   * carries over except the three things that must stay unique: the server
   * `id` (the copy is a brand-new variant, not an edit of the original), the
   * SKU (re-allocated from the tenant sequence, or blanked if the seed hasn't
   * loaded — a duplicate SKU is rejected on save), and the barcode (it labels
   * one physical item, so it can't belong to two).
   */
  const duplicateVariant = (key: string) => {
    setVariants(rows => {
      const i = rows.findIndex(r => r.key === key);
      if (i === -1) return rows;
      const src = rows[i];
      const copy: VariantRow = {
        ...src,
        key: newKey(),
        id: undefined,
        _delete: undefined,
        name: src.name.trim() ? `${src.name.trim()} copy` : '',
        sku: nextSkuFrom(rows) ?? '',
        barcode: '',
        // Fresh array — the copy and the original must not share one.
        attributeValueIds: [...src.attributeValueIds],
      };
      return [...rows.slice(0, i + 1), copy, ...rows.slice(i + 1)];
    });
  };

  const toggleAdvanced = (key: string) => {
    setShowAdvancedFor(set => {
      const next = new Set(set);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };

  // Fill a variant's SKU with the next value in the tenant's sequence.
  // Seeds from the server suggestion but also scans SKUs already typed
  // into other rows on this prefix, so generating across several variants
  // yields ASD-0001, ASD-0002, … without colliding within the form. The
  // final uniqueness guarantee is still the backend's on save.
  // `skipKey` omits one row from the scan. The Auto button passes the row it
  // is writing to so re-clicking is idempotent — otherwise it would count the
  // value it just wrote and advance past it, leaving a numbering gap.
  const nextSkuFrom = (rows: VariantRow[], skipKey?: string): string | null => {
    if (!skuSeed) return null;
    const { prefix } = skuSeed;
    const upperPrefix = prefix.toUpperCase();
    let maxUsed = skuSeed.nextInt - 1;
    for (const v of rows) {
      if (v.key === skipKey || v._delete) continue;
      const sku = v.sku.trim();
      if (!sku.toUpperCase().startsWith(upperPrefix + '-')) continue;
      // Read the digits right after the prefix separator, not a trailing
      // scan — a suffix like ASD-0007-2 must not read as 2 (matches the
      // backend allocator).
      const m = sku.slice(prefix.length + 1).match(/^(\d+)/);
      if (m) maxUsed = Math.max(maxUsed, parseInt(m[1], 10));
    }
    return `${prefix}-${String(maxUsed + 1).padStart(4, '0')}`;
  };

  const generateSku = (key: string) => {
    const sku = nextSkuFrom(variants, key);
    if (sku) updateVariant(key, { sku });
  };

  // Write a scanned barcode onto whichever row opened the scanner, then
  // close it. A no-op if the scanner somehow closed before decoding.
  const handleBarcodeDetected = (code: string) => {
    if (scanningVariantKey) updateVariant(scanningVariantKey, { barcode: code });
    setScanningVariantKey(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Product name is required');
      return;
    }
    if (visibleVariants.length === 0) {
      setError('At least one variant is required');
      return;
    }
    for (const v of visibleVariants) {
      // A named variant only makes sense in multi-variant mode; simple
      // products own a single unnamed variant, so the name requirement is
      // scoped to the case where the field is actually shown.
      if (hasVariants && !v.name.trim()) { setError('Every variant needs a name'); return; }
      if (!v.sku.trim()) { setError('Every variant needs a SKU'); return; }
      if (!v.price || Number(v.price) < 0) { setError(`Variant "${v.sku || '(unnamed)'}" needs a non-negative price`); return; }
    }

    const variantPayload = variants.map(v => toVariantDraft(v, mode === 'edit'));

    setIsSubmitting(true);
    try {
      let saved: ApiProduct | undefined;
      if (mode === 'create') {
        ({ product: saved } = await createProduct({
          name: name.trim(),
          description: description.trim() || null,
          category_id: categoryId,
          image_url: images[0] ?? null,
          images,
          is_active: isActive,
          attribute_value_ids: attributeValueIds,
          variants: variantPayload,
          location_id: activeLocationId,
        }));
      } else if (product) {
        ({ product: saved } = await updateProduct(product.id, {
          name: name.trim(),
          description: description.trim() || null,
          category_id: categoryId,
          image_url: images[0] ?? null,
          images,
          is_active: isActive,
          attribute_value_ids: attributeValueIds,
          variants: variantPayload,
          location_id: activeLocationId,
        }));
      }
      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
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
  };
}
