import { useCallback } from 'react';
import type { Block, Page, PageChange } from '../types/block';
import type { ClientMessage } from '../types/messages';
import { createBlock, insertBlockAfter, removeBlock } from '../store/pageStore';
import {
  updateBlockContent, transformBlock,
  flattenBlockIds, isAtStart, isAtEnd,
  indentBlock, outdentBlock, mergeBlockContent,
} from './editorHelpers';

interface UseBlockKeyboardArgs {
  page: Page;
  onPageChange: (change: PageChange) => void;
  blockRefs: React.RefObject<Map<string, HTMLElement>>;
  focusBlock: (id: string, atEnd?: boolean) => void;
  focusBlockAtOffset: (id: string, offset: number) => void;
  handleMoveBlock: (id: string, direction: 'up' | 'down') => void;
  saveForUndo: () => void;
  undo: () => boolean;
  redo: () => boolean;
  sendMutation: (build: (hlc: string) => ClientMessage, keys: string[]) => void;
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
  sendMutation,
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

    // Inline rich-text formatting is disabled until inline marks are modeled
    // in editor state and can survive rerenders and collaboration sync.
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey) {
      if (e.key === 'b' || e.key === 'i' || e.key === 'u') {
        e.preventDefault();
        return;
      }
    }

    // Tab / Shift+Tab: Indent / Outdent
    if (e.key === 'Tab') {
      e.preventDefault();
      saveForUndo();
      const newBlocks = e.shiftKey
        ? outdentBlock(page.blocks, block.id)
        : indentBlock(page.blocks, block.id);
      onPageChange({ ...page, blocks: newBlocks });
      sendMutation((hlc) => ({ type: e.shiftKey ? 'block:outdent' : 'block:indent', blockId: block.id, hlc }), [`block:${block.id}`]);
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
        sendMutation((hlc) => ({ type: 'block:insert', afterId: block.id, block: newBlock, hlc }), [`block:${newBlock.id}`]);
        focusBlock(newBlock.id);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        saveForUndo();
        const flatIds = flattenBlockIds(page.blocks);
        const idx = flatIds.indexOf(block.id);
        if (idx > 0) {
          onPageChange({ ...page, blocks: removeBlock(page.blocks, block.id) });
          sendMutation((hlc) => ({ type: 'block:delete', blockId: block.id, hlc }), [`block:${block.id}`]);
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
          sendMutation((hlc) => ({ type: 'block:update', blockId: block.id, content: '', hlc }), [`block:${block.id}`]);
          sendMutation((hlc) => ({ type: 'block:transform', blockId: block.id, blockType: 'code', properties: {}, hlc }), [`block:${block.id}`]);
          requestAnimationFrame(() => focusBlock(block.id));
          return;
        }
      }
      e.preventDefault();
      saveForUndo();
      const newBlock = createBlock('text', '');
      onPageChange({ ...page, blocks: insertBlockAfter(page.blocks, block.id, newBlock) });
      sendMutation((hlc) => ({ type: 'block:insert', afterId: block.id, block: newBlock, hlc }), [`block:${newBlock.id}`]);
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
          sendMutation((hlc) => ({ type: 'block:delete', blockId: block.id, hlc }), [`block:${block.id}`]);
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
          sendMutation((hlc) => ({ type: 'block:merge', targetId: prevId, sourceId: block.id, hlc }), [`block:${prevId}`, `block:${block.id}`]);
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
  }, [page, onPageChange, focusBlock, focusBlockAtOffset, handleMoveBlock, saveForUndo, undo, redo, blockRefs, sendMutation]);
}
