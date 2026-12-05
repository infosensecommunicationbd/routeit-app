import React, { useEffect, useRef, useState } from 'react';
import { resizeImageFile } from '../../utils/resizeImage';

const MAX_IMAGES = 4;
const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Controlled image picker for support composers. The parent owns the
 * `images` File[] and hands it to the send call; this renders the
 * "Attach image" button + removable thumbnail strip, guards mime / size /
 * count, and downscales each pick with the shared resizeImageFile so a
 * phone photo never trips the reverse-proxy body limit.
 */
const ImageAttachField: React.FC<{
  images: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
}> = ({ images, onChange, disabled }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [previews, setPreviews] = useState<string[]>([]);

  useEffect(() => {
    const urls = images.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [images]);

  const handlePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!picked.length) return;
    setError(null);

    const room = MAX_IMAGES - images.length;
    const next: File[] = [];
    for (const file of picked.slice(0, room)) {
      if (!file.type.startsWith('image/')) {
        setError('Only image files can be attached.');
        continue;
      }
      if (file.size > MAX_BYTES) {
        setError('Each image must be 5 MB or smaller.');
        continue;
      }
      try {
        next.push(await resizeImageFile(file, { maxDim: 1600 }));
      } catch {
        next.push(file);
      }
    }
    if (picked.length > room) setError(`You can attach up to ${MAX_IMAGES} images.`);
    if (next.length) onChange([...images, ...next]);
  };

  const remove = (idx: number) => onChange(images.filter((_, i) => i !== idx));

  return (
    <div>
      {images.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {images.map((file, i) => (
            <div key={i} className="relative">
              <img
                src={previews[i]}
                alt={file.name}
                className="h-14 w-14 rounded-lg border border-slate-200 object-cover"
              />
              <button
                type="button"
                onClick={() => remove(i)}
                aria-label="Remove image"
                className="absolute -right-1.5 -top-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-white shadow hover:bg-slate-700"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handlePick}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={disabled || images.length >= MAX_IMAGES}
        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M18.375 12.739l-7.693 7.693a4.5 4.5 0 01-6.364-6.364l10.94-10.94A3 3 0 1119.5 7.372L8.552 18.32m.009-.01l-.01.01m5.699-9.941l-7.81 7.81a1.5 1.5 0 002.112 2.13" />
        </svg>
        Attach image
      </button>
      {error && <p className="mt-1 text-[11px] font-semibold text-red-600">{error}</p>}
    </div>
  );
};

export default ImageAttachField;
