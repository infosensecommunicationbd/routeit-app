import React, { useMemo } from 'react';

/**
 * Renders `text` with every case-insensitive occurrence of `query` wrapped in
 * a `<mark>`. Used by in-thread search so a hit is visible at the word, not
 * just as a ring around the whole message.
 *
 * The query is escaped before it becomes a regex — support searches are free
 * text and a stray `(` or `*` would otherwise throw.
 */
const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

interface HighlightedTextProps {
  text: string;
  /** Empty/blank renders `text` untouched. */
  query?: string;
  /** Override the mark styling — the default reads on light surfaces. */
  markClassName?: string;
}

const HighlightedText: React.FC<HighlightedTextProps> = ({
  text,
  query,
  markClassName = 'bg-yellow-200 text-gray-900 rounded-[2px]',
}) => {
  const parts = useMemo(() => {
    const needle = (query ?? '').trim();
    if (!needle) return null;
    // Capturing group keeps the matched text in the split output.
    return text.split(new RegExp(`(${escapeRegExp(needle)})`, 'gi'));
  }, [text, query]);

  if (!parts) return <>{text}</>;

  const needle = (query ?? '').trim().toLowerCase();
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === needle
          ? <mark key={i} className={markClassName}>{part}</mark>
          : <React.Fragment key={i}>{part}</React.Fragment>,
      )}
    </>
  );
};

export default HighlightedText;
