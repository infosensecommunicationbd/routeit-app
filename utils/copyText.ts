/**
 * Copy text to the clipboard. Uses the async Clipboard API, and falls back to
 * a hidden textarea when that is unavailable (an insecure context) or refused
 * (permission denied). Resolves true when the text was copied.
 */
export async function copyText(value: string): Promise<boolean> {
  try {
    if (!navigator.clipboard) throw new Error('no clipboard');
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = value;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    document.body.removeChild(area);
    return copied;
  }
}
