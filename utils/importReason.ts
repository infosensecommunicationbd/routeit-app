/** The API prefixes a bulk-import rejection reason with its own batch position
 *  ("Row 3: ..."), which differs from the spreadsheet line once rows were
 *  filtered client-side. Callers show the line themselves, so drop the prefix. */
export const stripRowPrefix = (reason: string): string => reason.replace(/^Row \d+:\s*/i, '');
