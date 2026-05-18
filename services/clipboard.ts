import * as Clipboard from 'expo-clipboard';

let clipboardTimerId: ReturnType<typeof setTimeout> | null = null;
let lastCopiedValue: string | null = null;

/**
 * Copy text to clipboard with auto-clear after specified timeout
 */
export async function copyToClipboard(
  text: string,
  timeoutSeconds: number = 30
): Promise<void> {
  // Clear any existing timer
  if (clipboardTimerId) {
    clearTimeout(clipboardTimerId);
    clipboardTimerId = null;
  }

  // Copy to clipboard
  await Clipboard.setStringAsync(text);
  lastCopiedValue = text;

  // Set auto-clear timer
  if (timeoutSeconds > 0) {
    clipboardTimerId = setTimeout(async () => {
      await clearClipboard();
    }, timeoutSeconds * 1000);
  }
}

/**
 * Clear the clipboard if it still contains our copied value
 */
export async function clearClipboard(): Promise<void> {
  if (clipboardTimerId) {
    clearTimeout(clipboardTimerId);
    clipboardTimerId = null;
  }

  try {
    // Only clear if the clipboard still contains our value
    const currentValue = await Clipboard.getStringAsync();
    if (currentValue === lastCopiedValue) {
      await Clipboard.setStringAsync('');
    }
  } catch (error) {
    // Clipboard access might fail, just clear our reference
  }

  lastCopiedValue = null;
}

/**
 * Check if clipboard contains our copied value
 */
export async function hasOurContent(): Promise<boolean> {
  if (!lastCopiedValue) return false;

  try {
    const currentValue = await Clipboard.getStringAsync();
    return currentValue === lastCopiedValue;
  } catch {
    return false;
  }
}

/**
 * Get the remaining time until clipboard auto-clears (for UI display)
 * Note: This is approximate and only works if called soon after copy
 */
export function getClipboardTimeoutRemaining(): number {
  // This is a simplified version - in production you'd track the exact time
  return clipboardTimerId ? 1 : 0;
}

/**
 * Cancel auto-clear (keep value in clipboard)
 */
export function cancelAutoClear(): void {
  if (clipboardTimerId) {
    clearTimeout(clipboardTimerId);
    clipboardTimerId = null;
  }
}
