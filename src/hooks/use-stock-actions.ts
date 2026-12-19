import { useCallback, useEffect, useRef, useState } from 'react';

import { db } from '@/db/client';
import { undoMany } from '@/db/repositories/stock';
import { rescheduleExpiryNotifications } from '@/notifications';

const UNDO_MS = 5000;

export type Undo = { message: string; historyIds: string[] };

/**
 * Runs stock actions, shows a 5 s undo bar and keeps expiry notifications in sync.
 * `onChange` is called after every successful or failed action so the screen reloads.
 */
export function useStockActions(onChange: () => void) {
  const [undo, setUndo] = useState<Undo | null>(null);
  const [actionError, setActionError] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  useEffect(() => clearTimer, []);

  const run = useCallback(
    (action: () => { historyIds: string[] }, message: string) => {
      try {
        const { historyIds } = action();
        setActionError(false);
        clearTimer();
        setUndo({ message, historyIds });
        timer.current = setTimeout(() => setUndo(null), UNDO_MS);
        void rescheduleExpiryNotifications();
      } catch {
        setActionError(true);
      }
      onChange();
    },
    [onChange],
  );

  const undoLast = useCallback(() => {
    if (!undo) return;
    try {
      undoMany(db, undo.historyIds);
      setActionError(false);
      void rescheduleExpiryNotifications();
    } catch {
      setActionError(true);
    }
    clearTimer();
    setUndo(null);
    onChange();
  }, [undo, onChange]);

  return { undo, actionError, run, undoLast };
}
