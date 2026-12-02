import { useEffect } from 'react';
let locks = 0;
let originalOverflow = '';
/** Multiple overlapping modals must not restore body scrolling prematurely. */
export function useBodyScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    if (locks++ === 0) { originalOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; }
    return () => { if (--locks === 0) document.body.style.overflow = originalOverflow; };
  }, [active]);
}
