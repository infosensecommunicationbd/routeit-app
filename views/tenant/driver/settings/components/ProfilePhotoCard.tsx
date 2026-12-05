import React, { useState } from 'react';
import { ImageCropModal, dataUrlToFile } from '../../../../../components/common/ImageCropModal';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import CameraCaptureButton from '../../../../../components/common/CameraCaptureButton';
import { useCanCapturePhoto } from '../../../../../utils/useCanCapturePhoto';
import { IconCamera } from './icons';

interface Props {
  /** Resolved avatar URL, or empty when the driver has no photo on file. */
  avatar: string | null | '';
  /** Fallback initial shown in the empty tile (the driver's first name). */
  fallbackName: string;
  avatarInputRef: React.RefObject<HTMLInputElement>;
  avatarUploading: boolean;
  avatarError: string | null;
  handleAvatarFile: (file: File | null) => void | Promise<void>;
  handleAvatarRemove: () => void | Promise<void>;
}

/*
 * The driver's profile-photo card: photo tile, upload / change / remove
 * buttons, the shared crop dialog and the remove confirmation. Shared by
 * Settings > Profile and the verification flow's Details step, which both
 * drive it from the same settings hook.
 */
const ProfilePhotoCard: React.FC<Props> = ({
  avatar,
  fallbackName,
  avatarInputRef,
  avatarUploading,
  avatarError,
  handleAvatarFile,
  handleAvatarRemove,
}) => {
  // Source dataURL for the shared crop dialog — set when the driver picks a
  // raster image, cleared on cancel/apply.
  const [cropSrc, setCropSrc] = useState<string | null>(null);

  // Removing the avatar is destructive (customers stop seeing the photo), so
  // the "Remove" button opens the shared ConfirmDialog before the handler runs.
  const [confirmingRemove, setConfirmingRemove] = useState(false);

  // Phones get a front-camera button too, so a driver takes the photo on the
  // spot instead of hunting for one in their files.
  const canCapture = useCanCapturePhoto();

  const handlePickedFile = (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      // Let the settings hook surface its "Choose an image file." error.
      void handleAvatarFile(file);
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => setCropSrc(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleCropConfirm = (croppedDataUrl: string) => {
    setCropSrc(null);
    void handleAvatarFile(dataUrlToFile(croppedDataUrl, 'avatar.jpg'));
  };

  return (
    <>
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h3 className="text-[13px] font-semibold text-gray-900">Profile photo</h3>
          <p className="text-[11px] text-gray-500 mt-0.5">Your photo will be shown to customers on active deliveries.</p>
        </div>
        <div className="p-6">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              className="relative group rounded-2xl"
              aria-label="Upload profile photo"
            >
              <div className="w-24 h-24 rounded-2xl bg-linear-to-br from-[#2548AB] to-[#1a3278] flex items-center justify-center text-3xl font-bold text-white shadow-lg shadow-blue-500/20 overflow-hidden">
                {avatar ? (
                  <img src={avatar} alt="Avatar" className="h-full w-full object-cover" />
                ) : (
                  (fallbackName || 'D').charAt(0).toUpperCase()
                )}
              </div>
              <div className="absolute inset-0 rounded-2xl bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer">
                <IconCamera className="w-6 h-6 text-white" />
              </div>
              {avatarUploading && (
                <div className="absolute inset-0 rounded-2xl bg-white/70 flex items-center justify-center">
                  <svg className="w-5 h-5 animate-spin text-[#2548AB]" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" /></svg>
                </div>
              )}
            </button>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                // Reset so picking the same file twice still triggers onChange.
                e.target.value = '';
                handlePickedFile(file);
              }}
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={avatarUploading}
                  className="px-4 py-2 text-[12px] font-medium bg-[#2548AB] text-white rounded-lg hover:bg-[#1a3278] transition-colors shadow-sm disabled:opacity-60"
                >
                  {avatarUploading ? 'Uploading…' : (avatar ? 'Change photo' : 'Upload photo')}
                </button>
                {canCapture && (
                  <CameraCaptureButton
                    facing="user"
                    disabled={avatarUploading}
                    onCapture={handlePickedFile}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 text-[12px] font-medium rounded-lg border transition-colors ${
                      avatarUploading ? 'border-gray-200 text-gray-400 cursor-not-allowed' : 'cursor-pointer border-[#2548AB] text-[#2548AB] hover:bg-[#2548AB]/5'
                    }`}
                  >
                    <IconCamera className="w-4 h-4" />
                    Take a selfie
                  </CameraCaptureButton>
                )}
                {avatar && (
                  <button
                    type="button"
                    onClick={() => setConfirmingRemove(true)}
                    disabled={avatarUploading}
                    className="px-3 py-2 text-[12px] font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
                  >
                    Remove
                  </button>
                )}
              </div>
              <p className="text-[11px] text-gray-500 mt-2">PNG or JPG. Max 5 MB.</p>
              <p className="text-[11px] text-gray-500 mt-1">
                Recommended size <span className="font-semibold text-gray-500">512 x 512 px</span>.
              </p>
              {avatarError && (
                <p className="text-[11px] text-red-600 mt-1.5">{avatarError}</p>
              )}
            </div>
          </div>
        </div>
      </div>

      <ImageCropModal
        show={cropSrc !== null}
        imageSrc={cropSrc}
        onCancel={() => setCropSrc(null)}
        onConfirm={handleCropConfirm}
      />

      <ConfirmDialog
        open={confirmingRemove}
        title="Remove profile photo?"
        message="Your photo is removed right away and customers will no longer see it on active deliveries."
        confirmLabel="Remove photo"
        variant="danger"
        onConfirm={() => { setConfirmingRemove(false); void handleAvatarRemove(); }}
        onCancel={() => setConfirmingRemove(false)}
      />
    </>
  );
};

export default ProfilePhotoCard;
