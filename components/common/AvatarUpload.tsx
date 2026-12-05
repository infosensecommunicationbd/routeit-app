import React, { useEffect, useRef, useState } from 'react';
import ProfileAvatar from './ProfileAvatar';
import { ImageCropModal, dataUrlToFile } from './ImageCropModal';

interface AvatarUploadProps {
  name: string;
  avatar?: string | null;
  onAvatarChange: (url: string | null, file?: File | null) => void;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_PX = { sm: 'w-16 h-16', md: 'w-20 h-20', lg: 'w-24 h-24', xl: 'w-28 h-28' };
const AVATAR_SIZE = { sm: 'xl' as const, md: 'xl' as const, lg: 'xl' as const, xl: 'xl' as const };

const AvatarUpload: React.FC<AvatarUploadProps> = ({ name, avatar, onAvatarChange, size = 'md' }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  // Source dataURL for the shared crop dialog — set when the user picks a
  // raster image, cleared on cancel/apply.
  const [cropSrc, setCropSrc] = useState<string | null>(null);

  // When the parent settles on a resolved (server) avatar URL, drop the
  // local blob preview so we render the persisted URL, and free the blob.
  // If the parent instead mirrored OUR blob back (optimistic preview while
  // the upload is in flight), keep the preview alive — nulling it here
  // without revoking orphaned the blob forever (one leaked object URL per
  // photo change); the revoke happens on the next pass, when `avatar`
  // moves to the resolved server URL (or rolls back on failure).
  useEffect(() => {
    setPreview((prev) => {
      if (!prev) return null;
      if (prev === avatar) return prev;
      if (prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return null;
    });
  }, [avatar]);

  const displayUrl = preview || avatar || null;

  /** Hand a finished (cropped or vector) file to the parent with a local
   *  blob preview. Frees a superseded blob if the user picks a second image
   *  before the first upload resolves. */
  const emitFile = (file: File) => {
    const url = URL.createObjectURL(file);
    setPreview((prev) => {
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return url;
    });
    onAvatarChange(url, file);
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset so picking the same file twice still triggers onChange.
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    if (file.type === 'image/svg+xml') {
      // Vector passthrough — cropping via canvas would rasterize the asset
      // and defeat its purpose.
      emitFile(file);
      return;
    }
    // Raster images go through the shared crop dialog. The crop output is
    // a 512×512 JPEG, so the upload stays comfortably under any
    // gateway/proxy body limit (the real cause of silent "Failed to fetch"
    // errors on multi-MB phone-camera photos).
    const reader = new FileReader();
    reader.onloadend = () => setCropSrc(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleCropConfirm = (croppedDataUrl: string) => {
    setCropSrc(null);
    emitFile(dataUrlToFile(croppedDataUrl, 'avatar.jpg'));
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPreview((prev) => {
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return null;
    });
    onAvatarChange(null, null);
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <>
      <div className="flex flex-col items-center gap-2.5">
        <div
          className={`${SIZE_PX[size]} relative rounded-full cursor-pointer group`}
          onClick={() => fileRef.current?.click()}
        >
          <div className={`${SIZE_PX[size]} rounded-full overflow-hidden`}>
            {displayUrl ? (
              <img src={displayUrl} alt={name} className="w-full h-full object-cover" />
            ) : (
              <ProfileAvatar name={name || 'U'} size={AVATAR_SIZE[size]} className={SIZE_PX[size]} />
            )}
          </div>
          <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleFile}
            className="hidden"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="text-[11px] font-semibold text-[#2548AB] hover:text-[#1e3d8f] transition-colors"
          >
            {displayUrl ? 'Change photo' : 'Upload photo'}
          </button>
          {displayUrl && (
            <>
              <span className="text-gray-300">|</span>
              <button
                type="button"
                onClick={handleRemove}
                className="text-[11px] font-medium text-gray-400 hover:text-red-500 transition-colors"
              >
                Remove
              </button>
            </>
          )}
        </div>
      </div>

      <ImageCropModal
        show={cropSrc !== null}
        imageSrc={cropSrc}
        onCancel={() => setCropSrc(null)}
        onConfirm={handleCropConfirm}
      />
    </>
  );
};

export default AvatarUpload;
