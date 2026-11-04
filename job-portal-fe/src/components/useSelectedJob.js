import { useCallback, useRef } from 'react';

// A dashboard can render the same card again after an application or posting update.
// Move focus only on arrival from the Jobs dropdown.
export function useSelectedJob() {
  const focused = useRef(false);
  return useCallback(node => {
    if (!node || focused.current) return;
    focused.current = true;
    node.focus({ preventScroll: true });
    node.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, []);
}
