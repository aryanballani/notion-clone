import { useCallback } from 'react';
import type { Block, Page } from '../types/block';
import { createBlock, insertBlockAfter, removeBlock } from '../store/pageStore';
import {
  updateBlockContent, transformBlock,
  flattenBlockIds, isAtStart, isAtEnd,
  indentBlock, outdentBlock, mergeBlockContent,
} from './editorHelpers';

interface UseBlockKeyboardArgs {
  page: Page;
  onPageChange: (page: Page) => void;
  blockRefs: React.RefObject<Map<string, HTMLElement>>;
  focusBlock: (id: string, atEnd?: boolean) => void;
  focusBlockAtOffset: (id: string, offset: number) => void;
  handleMoveBlock: (id: string, direction: 'up' | 'down') => void;
  saveForUndo: () => void;
  undo: () => boolean;
  redo: () => boolean;
}

export function useBlockKeyboard({
  page,
  onPageChange,
  blockRefs,
  focusBlock,
  focusBlockAtOffset,
  handleMoveBlock,
  saveForUndo,
  undo,
  redo,
}: UseBlockKeyboardArgs) {
  return useCallback((e: React.KeyboardEvent, block: Block) => {
    // Ctrl+Z / Ctrl+Y: Undo/Redo
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === 'z') {
      if (undo()) e.preventDefault();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.shiftKey && e.key === 'z'))) {
      if (redo()) e.preventDefault();
      return;
    }

    // Ctrl+B / Ctrl+I / Ctrl+U: Inline formatting
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey) {
      if (e.key === 'b') { e.preventDefault(); document.execCommand('bold'); return; }
      if (e.key === 'i') { e.preventDefault(); document.execCommand('italic'); return; }
      if (e.key === 'u') { e.preventDefault(); document.execCommand('underline'); return; }
    }

    // Tab / Shift+Tab: Indent / Outdent
    if (e.key === 'Tab') {
      e.preventDefault();
      saveForUndo();
      const newBlocks = e.shiftKey
        ? outdentBlock(page.blocks, block.id)
        : indentBlock(page.blocks, block.id);
      onPageChange({ ...page, blocks: newBlocks });
      requestAnimationFrame(() => focusBlock(block.id, true));
      return;
    }

    // Non-editable blocks (divider)
    if (block.type === 'divider') {
      if (e.key === 'Enter') {
        e.preventDefault();
        saveForUndo();
        const newBlock = createBlock('text', '');
        onPageChange({ ...page, blocks: insertBlockAfter(page.blocks, block.id, newBlock) });
        focusBlock(newBlock.id);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        saveForUndo();
        const flatIds = flattenBlockIds(page.blocks);
        const idx = flatIds.indexOf(block.id);
        if (idx > 0) {
          onPageChange({ ...page, blocks: removeBlock(page.blocks, block.id) });
          focusBlock(flatIds[idx - 1], true);
        }
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const flatIds = flattenBlockIds(page.blocks);
        const idx = flatIds.indexOf(block.id);
        if (e.key === 'ArrowUp' && idx > 0) focusBlock(flatIds[idx - 1], true);
        if (e.key === 'ArrowDown' && idx < flatIds.length - 1) focusBlock(flatIds[idx + 1]);
      }
      return;
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      if (block.type === 'text') {
        const el = blockRefs.current?.get(block.id);
        if (el?.textContent === '```') {
          e.preventDefault();
          saveForUndo();
          const newBlocks = transformBlock(
            updateBlockContent(page.blocks, block.id, ''), block.id, 'code',
          );
          onPageChange({ ...page, blocks: newBlocks });
          requestAnimationFrame(() => focusBlock(block.id));
          return;
        }
      }
      e.preventDefault();
      saveForUndo();
      const newBlock = createBlock('text', '');
      onPageChange({ ...page, blocks: insertBlockAfter(page.blocks, block.id, newBlock) });
      focusBlock(newBlock.id);
      return;
    }

    if (e.ctrlKey && e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      handleMoveBlock(block.id, e.key === 'ArrowUp' ? 'up' : 'down');
      requestAnimationFrame(() => focusBlock(block.id));
      return;
    }

    if (e.key === 'Backspace') {
      const el = blockRefs.current?.get(block.id);
      const content = el?.textContent ?? '';
      if (content === '') {
        e.preventDefault();
        saveForUndo();
        const flatIds = flattenBlockIds(page.blocks);
        const idx = flatIds.indexOf(block.id);
        if (idx > 0) {
          onPageChange({ ...page, blocks: removeBlock(page.blocks, block.id) });
          focusBlock(flatIds[idx - 1], true);
        }
        return;
      }
      const sel = window.getSelection();
      if (sel && isAtStart(sel, el)) {
        e.preventDefault();
        saveForUndo();
        const flatIds = flattenBlockIds(page.blocks);
        const idx = flatIds.indexOf(block.id);
        if (idx > 0) {
          const prevId = flatIds[idx - 1];
          const { blocks: merged, cursorOffset } = mergeBlockContent(page.blocks, prevId, block.id);
          onPageChange({ ...page, blocks: merged });
          requestAnimationFrame(() => focusBlockAtOffset(prevId, cursorOffset));
        }
        return;
      }
    }

    if (e.key === 'ArrowUp') {
      const sel = window.getSelection();
      if (sel && isAtStart(sel, blockRefs.current?.get(block.id))) {
        e.preventDefault();
        const flatIds = flattenBlockIds(page.blocks);
        const idx = flatIds.indexOf(block.id);
        if (idx > 0) focusBlock(flatIds[idx - 1], true);
      }
    }

    if (e.key === 'ArrowDown') {
      const sel = window.getSelection();
      if (sel && isAtEnd(sel, blockRefs.current?.get(block.id))) {
        e.preventDefault();
        const flatIds = flattenBlockIds(page.blocks);
        const idx = flatIds.indexOf(block.id);
        if (idx < flatIds.length - 1) focusBlock(flatIds[idx + 1]);
      }
    }
  }, [page, onPageChange, focusBlock, focusBlockAtOffset, handleMoveBlock, saveForUndo, undo, redo, blockRefs]);
}
