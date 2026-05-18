import { useCallback, useState } from 'react';
import { copyToClipboard, clearClipboard } from '@/services/clipboard';
import { useSettingsStore } from '@/stores';

export function useClipboard() {
  const clipboardTimeout = useSettingsStore((state) => state.clipboardTimeout);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const copy = useCallback(
    async (text: string, fieldName?: string) => {
      await copyToClipboard(text, clipboardTimeout);
      setCopiedField(fieldName || 'text');

      // Clear the visual indicator after a short delay
      setTimeout(() => {
        setCopiedField(null);
      }, 2000);
    },
    [clipboardTimeout]
  );

  const clear = useCallback(async () => {
    await clearClipboard();
    setCopiedField(null);
  }, []);

  return {
    copy,
    clear,
    copiedField,
    timeout: clipboardTimeout,
  };
}
