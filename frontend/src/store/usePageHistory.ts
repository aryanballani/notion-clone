import { useCallback, useEffect, useRef } from 'react';
import type { Page, PageChange } from '../types/block';

export function usePageHistory(page: Page, onPageChange: (change: PageChange) => void) {
  const undoStack = useRef<Page[]>([]);
  const redoStack = useRef<Page[]>([]);

  const save = useCallback(() => {
    undoStack.current.push(page);
    redoStack.current = [];
    if (undoStack.current.length > 30) undoStack.current.shift();
  }, [page]);

  const undo = useCallback(() => {
    const prev = undoStack.current.pop();
    if (!prev) return false;
    redoStack.current.push(page);
    onPageChange(prev);
    return true;
  }, [page, onPageChange]);

  const redo = useCallback(() => {
    const next = redoStack.current.pop();
    if (!next) return false;
    undoStack.current.push(page);
    onPageChange(next);
    return true;
  }, [page, onPageChange]);

  const reset = useCallback(() => {
    undoStack.current = [];
    redoStack.current = [];
  }, []);

  useEffect(() => {
    reset();
  }, [page.id, reset]);

  return { save, undo, redo, reset };
}
