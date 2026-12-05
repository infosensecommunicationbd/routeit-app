import React from 'react';

interface Props {
  /** `environment` opens the rear camera (vehicles, documents); `user` the
   *  front one (a profile selfie). Phones that can't honour it fall back to
   *  whichever camera they have. */
  facing: 'environment' | 'user';
  onCapture: (file: File) => void;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}

/*
 * A button that opens the device camera straight away. `capture` makes a
 * phone browser skip its chooser — on recent Android that chooser is the
 * photo picker, which has no camera entry at all. Desktop browsers ignore
 * `capture` and show a plain file dialog, so render this only where
 * `useCanCapturePhoto()` is true.
 */
const CameraCaptureButton: React.FC<Props> = ({ facing, onCapture, disabled = false, className = '', children }) => (
  <label className={className} aria-disabled={disabled || undefined}>
    {children}
    <input
      type="file"
      accept="image/*"
      capture={facing}
      className="hidden"
      disabled={disabled}
      onChange={(e) => {
        const file = e.target.files?.[0];
        // Reset so a second capture still fires onChange.
        e.target.value = '';
        if (file) onCapture(file);
      }}
    />
  </label>
);

export default CameraCaptureButton;
