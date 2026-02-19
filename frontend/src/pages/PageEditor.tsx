import { useCallback, useRef, useState } from 'react';
import type { Block, Page } from '../types/block';
import { createBlock, insertBlockAfter, removeBlock, moveBlock, findBlockById } from '../store/pageStore';
import { usePageHistory } from '../store/usePageHistory';
import BlockRenderer from '../components/BlockRenderer';
import SlashMenu from '../components/SlashMenu';
import {
  updateBlockContent, toggleCheck, transformBlock,
  flattenBlockIds, isAtStart, isAtEnd, detectMarkdownShortcut, getBlockNumber,
  indentBlock, outdentBlock,
} from './editorHelpers';
import '../blocks/blocks.css';

interface Props {
  page: Page;
  onPageChange: (page: Page) => void;
}

interface SlashMenuState {
  blockId: string;
  position: { top: number; left: number };
}

export default function PageEditor({ page, onPageChange }: Props) {
  const blockRefs = useRef<Map<string, HTMLElement>>(new Map());
  const pendingFocusId = useRef<string | null>(null);
  const pendingSlashMenuId = useRef<string | null>(null);
  const [slashMenu, setSlashMenu] = useState<SlashMenuState | null>(null);
  const { save: saveForUndo, undo, redo } = usePageHistory(page, onPageChange);

  const registerRef = useCallback((id: string, el: HTMLElement | null) => {
    if (el) {
      blockRefs.current.set(id, el);
      if (pendingFocusId.current === id) {
        pendingFocusId.current = null;
        requestAnimationFrame(() => {
          el.focus();
          const sel = window.getSelection();
          if (sel) {
            sel.selectAllChildren(el);
            sel.collapseToStart();
          }
        });
      }
      if (pendingSlashMenuId.current === id) {
        pendingSlashMenuId.current = null;
        requestAnimationFrame(() => {
          el.focus();
          el.textContent = '/';
          const rect = el.getBoundingClientRect();
          setSlashMenu({ blockId: id, position: { top: rect.bottom + 4, left: rect.left } });
        });
      }
    } else {
      blockRefs.current.delete(id);
    }
  }, []);

  const focusBlock = useCallback((id: string, atEnd = false) => {
    const el = blockRefs.current.get(id);
    if (el) {
      el.focus();
      const sel = window.getSelection();
      if (sel) {
        sel.selectAllChildren(el);
        if (atEnd) sel.collapseToEnd();
        else sel.collapseToStart();
      }
    } else {
      pendingFocusId.current = id;
    }
  }, []);

  const handleUpdate = useCallback((id: string, content: string) => {
    const block = findBlockById(page.blocks, id);
    if (block && block.type === 'text') {
      const shortcut = detectMarkdownShortcut(content);
      if (shortcut) {
        saveForUndo();
        if (shortcut.type === 'divider') {
          let newBlocks = transformBlock(
            updateBlockContent(page.blocks, id, ''), id, 'divider',
          );
          const newBlock = createBlock('text', '');
          newBlocks = insertBlockAfter(newBlocks, id, newBlock);
          onPageChange({ ...page, blocks: newBlocks });
          focusBlock(newBlock.id);
        } else {
          let newBlocks = updateBlockContent(page.blocks, id, shortcut.remaining);
          newBlocks = transformBlock(newBlocks, id, shortcut.type, shortcut.properties);
          onPageChange({ ...page, blocks: newBlocks });
          requestAnimationFrame(() => focusBlock(id, true));
        }
        return;
      }
    }
    onPageChange({ ...page, blocks: updateBlockContent(page.blocks, id, content) });
  }, [page, onPageChange, focusBlock, saveForUndo]);

  const handleToggleCheck = useCallback((id: string) => {
    saveForUndo();
    onPageChange({ ...page, blocks: toggleCheck(page.blocks, id) });
  }, [page, onPageChange, saveForUndo]);

  const handleMoveBlock = useCallback((id: string, direction: 'up' | 'down') => {
    saveForUndo();
    onPageChange({ ...page, blocks: moveBlock(page.blocks, id, direction) });
  }, [page, onPageChange, saveForUndo]);

  const handleAddBlock = useCallback((afterId: string) => {
    saveForUndo();
    const newBlock = createBlock('text', '');
    onPageChange({
      ...page,
      blocks: insertBlockAfter(page.blocks, afterId, newBlock),
    });
    pendingSlashMenuId.current = newBlock.id;
  }, [page, onPageChange, saveForUndo]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent, block: Block) => {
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
        const el = blockRefs.current.get(block.id);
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
      const el = blockRefs.current.get(block.id);
      if ((el?.textContent ?? '') === '') {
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
    }

    if (e.key === 'ArrowUp') {
      const sel = window.getSelection();
      if (sel && isAtStart(sel, blockRefs.current.get(block.id))) {
        e.preventDefault();
        const flatIds = flattenBlockIds(page.blocks);
        const idx = flatIds.indexOf(block.id);
        if (idx > 0) focusBlock(flatIds[idx - 1], true);
      }
    }

    if (e.key === 'ArrowDown') {
      const sel = window.getSelection();
      if (sel && isAtEnd(sel, blockRefs.current.get(block.id))) {
        e.preventDefault();
        const flatIds = flattenBlockIds(page.blocks);
        const idx = flatIds.indexOf(block.id);
        if (idx < flatIds.length - 1) focusBlock(flatIds[idx + 1]);
      }
    }
  }, [page, onPageChange, focusBlock, handleMoveBlock, saveForUndo, undo, redo]);

  const handleSlashMenu = useCallback((blockId: string, rect: DOMRect) => {
    setSlashMenu({ blockId, position: { top: rect.bottom + 4, left: rect.left } });
  }, []);

  const handleSlashSelect = useCallback((blockId: string, type: Block['type'], properties?: Record<string, unknown>) => {
    setSlashMenu(null);
    saveForUndo();
    const el = blockRefs.current.get(blockId);
    if (el) {
      const text = el.textContent ?? '';
      el.textContent = text.startsWith('/') ? text.slice(1).trimStart() : text;
    }
    onPageChange({ ...page, blocks: transformBlock(page.blocks, blockId, type, properties) });
    requestAnimationFrame(() => focusBlock(blockId, true));
  }, [page, onPageChange, focusBlock, saveForUndo]);

  const handleTitleInput = useCallback((e: React.FormEvent<HTMLDivElement>) => {
    onPageChange({ ...page, title: e.currentTarget.textContent ?? '' });
  }, [page, onPageChange]);

  const isEmptyPage = page.blocks.length === 1 && page.blocks[0].content === '';

  return (
    <div className="main-content" onClick={() => setSlashMenu(null)}>
      <div className="page-header">
        <div className="page-header-actions">
          <button className="page-header-action">Add icon</button>
          <button className="page-header-action">Add cover</button>
        </div>
        <div
          className="page-title"
          contentEditable
          suppressContentEditableWarning
          onInput={handleTitleInput}
          data-placeholder="Untitled"
        >
          {page.title}
        </div>
      </div>
      <div className="block-list">
        {page.blocks.map((block, index) => (
          <BlockRenderer
            key={block.id}
            block={block}
            blockNumber={block.type === 'numbered' ? getBlockNumber(page.blocks, index) : undefined}
            onUpdate={handleUpdate}
            onToggleCheck={handleToggleCheck}
            onKeyDown={handleKeyDown}
            onSlashMenu={handleSlashMenu}
            registerRef={registerRef}
            onMoveBlock={handleMoveBlock}
            onAddBlock={handleAddBlock}
          />
        ))}
      </div>
      {isEmptyPage && (
        <div className="empty-page-hint">
          Press Enter to start writing, or type / for commands
        </div>
      )}
      {slashMenu && (
        <SlashMenu
          position={slashMenu.position}
          onSelect={(type, properties) => handleSlashSelect(slashMenu.blockId, type, properties)}
          onClose={() => setSlashMenu(null)}
        />
      )}
    </div>
  );
}
