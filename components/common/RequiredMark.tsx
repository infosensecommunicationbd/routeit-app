import React from 'react';

/**
 * Single source for the required-field indicator.
 *
 * Renders a red asterisk tight against the label text — callers must not
 * add a space before it: `Label<RequiredMark />` in JSX text, or
 * `{label}{required && <RequiredMark />}` inside form primitives.
 *
 * Color comes from the `--color-destructive` token (styles/app.css), so the
 * mark stays red regardless of the label's own color and flips to the softer
 * dark-surface shade automatically under `.dark-mode`.
 *
 * Visual only — never sets `required`/`aria-required` on the input;
 * validation stays with the caller. aria-hidden because the asterisk is
 * noise for screen readers; the input's own `required` attribute carries
 * the semantics.
 */
const RequiredMark: React.FC = () => (
  <span aria-hidden="true" className="text-destructive">*</span>
);

export default RequiredMark;
