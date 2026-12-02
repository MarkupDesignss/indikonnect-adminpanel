import { useEffect, useState } from 'react';
/** Allocate only after commit; dispose on replacement, close or unmount. */
export function useObjectUrl(file: Blob | null | undefined): string {
  const [preview, setPreview] = useState<{ file: Blob; url: string } | null>(null);
  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file);
    setPreview({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return preview?.file === file ? preview?.url ?? '' : '';
}
