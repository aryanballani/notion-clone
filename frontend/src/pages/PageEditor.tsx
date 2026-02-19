import { useCallback, useRef, useState } from 'react';
import type { Block, Page } from '../types/block';
import { createBlock, insertBlockAfter, removeBlock, moveBlock } from '../store/pageStore';
import BlockRenderer from '../components/BlockRenderer';
import SlashMenu from '../components/SlashMenu';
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
  const [slashMenu, setSlashMenu] = useState<SlashMenuState | null>(null);

  const registerRef = useCallback((id: string, el: HTMLElement | null) => {
    if (el) {
      blockRefs.current.set(id, el);
      if (pendingFocusId.current === id) {
        pendingFocusId.current = null;
        requestAnimationFrame(() => {
          el.focus();
          // Place cursor at start
          const sel = window.getSelection();
          if (sel) {
            sel.selectAllChildren(el);
            sel.collapseToStart();
          }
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
        if (atEnd) {
          sel.collapseToEnd();
        } else {
          sel.collapseToStart();
        }
      }
    } else {
      pendingFocusId.current = id;
    }
  }, []);

  const handleUpdate = useCallback((id: string, content: string) => {
    onPageChange({
      ...page,
      blocks: updateBlockContent(page.blocks, id, content),
    });
  }, [page, onPageChange]);

  const handleToggleCheck = useCallback((id: string) => {
    onPageChange({
      ...page,
      blocks: toggleCheck(page.blocks, id),
    });
  }, [page, onPageChange]);

  const handleMoveBlock = useCallback((id: string, direction: 'up' | 'down') => {
    onPageChange({
      ...page,
      blocks: moveBlock(page.blocks, id, direction),
    });
  }, [page, onPageChange]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent, block: Block) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const newBlock = createBlock('text', '');
      onPageChange({
        ...page,
        blocks: insertBlockAfter(page.blocks, block.id, newBlock),
      });
      focusBlock(newBlock.id);
      return;
    }

    // Ctrl+Shift+Arrow to reorder blocks
    if (e.ctrlKey && e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const direction = e.key === 'ArrowUp' ? 'up' : 'down';
      handleMoveBlock(block.id, direction);
      requestAnimationFrame(() => focusBlock(block.id));
      return;
    }

    if (e.key === 'Backspace') {
      const el = blockRefs.current.get(block.id);
      const content = el?.textContent ?? '';
      if (content === '') {
        e.preventDefault();
        // Find previous block to focus
        const flatIds = flattenBlockIds(page.blocks);
        const idx = flatIds.indexOf(block.id);
        if (idx > 0) {
          const prevId = flatIds[idx - 1];
          onPageChange({
            ...page,
            blocks: removeBlock(page.blocks, block.id),
          });
          focusBlock(prevId, true);
        }
        return;
      }
    }

    // Arrow up/down for block navigation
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
  }, [page, onPageChange, focusBlock, handleMoveBlock]);

  const handleSlashMenu = useCallback((blockId: string, rect: DOMRect) => {
    setSlashMenu({
      blockId,
      position: { top: rect.bottom + 4, left: rect.left },
    });
  }, []);

  const handleSlashSelect = useCallback((blockId: string, type: Block['type'], properties?: Record<string, unknown>) => {
    setSlashMenu(null);
    const el = blockRefs.current.get(blockId);
    // Remove the slash from content
    if (el) {
      const text = el.textContent ?? '';
      const cleaned = text.startsWith('/') ? text.slice(1).trimStart() : text;
      el.textContent = cleaned;
    }
    onPageChange({
      ...page,
      blocks: transformBlock(page.blocks, blockId, type, properties),
    });
    requestAnimationFrame(() => focusBlock(blockId, true));
  }, [page, onPageChange, focusBlock]);

  const handleTitleInput = useCallback((e: React.FormEvent<HTMLDivElement>) => {
    onPageChange({ ...page, title: e.currentTarget.textContent ?? '' });
  }, [page, onPageChange]);

  return (
    <div className="main-content" onClick={() => setSlashMenu(null)}>
      <div
        className="page-title"
        contentEditable
        suppressContentEditableWarning
        onInput={handleTitleInput}
        data-placeholder="Untitled"
      >
        {page.title}
      </div>
      <div className="block-list">
        {page.blocks.map((block) => (
          <BlockRenderer
            key={block.id}
            block={block}
            onUpdate={handleUpdate}
            onToggleCheck={handleToggleCheck}
            onKeyDown={handleKeyDown}
            onSlashMenu={handleSlashMenu}
            registerRef={registerRef}
            onMoveBlock={handleMoveBlock}
          />
        ))}
      </div>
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

// --- Helpers ---

function updateBlockContent(blocks: Block[], id: string, content: string): Block[] {
  return blocks.map((block) => {
    if (block.id === id) return { ...block, content };
    return { ...block, children: updateBlockContent(block.children, id, content) };
  });
}

function toggleCheck(blocks: Block[], id: string): Block[] {
  return blocks.map((block) => {
    if (block.id === id && block.type === 'todo') {
      return { ...block, properties: { ...block.properties, checked: !block.properties.checked } };
    }
    return { ...block, children: toggleCheck(block.children, id) };
  });
}

function transformBlock(
  blocks: Block[],
  id: string,
  type: Block['type'],
  properties?: Record<string, unknown>,
): Block[] {
  return blocks.map((block) => {
    if (block.id === id) {
      return {
        ...block,
        type,
        properties: properties ?? getDefaultProps(type),
      };
    }
    return { ...block, children: transformBlock(block.children, id, type, properties) };
  });
}

function getDefaultProps(type: Block['type']): Record<string, unknown> {
  switch (type) {
    case 'heading': return { level: 1 };
    case 'todo': return { checked: false };
    case 'toggle': return { open: false };
    default: return {};
  }
}

function flattenBlockIds(blocks: Block[]): string[] {
  const ids: string[] = [];
  for (const block of blocks) {
    ids.push(block.id);
    ids.push(...flattenBlockIds(block.children));
  }
  return ids;
}

function isAtStart(sel: Selection, el: HTMLElement | undefined): boolean {
  if (!el || !sel.rangeCount) return false;
  const range = sel.getRangeAt(0);
  return range.startOffset === 0 && (range.startContainer === el || range.startContainer === el.firstChild);
}

function isAtEnd(sel: Selection, el: HTMLElement | undefined): boolean {
  if (!el || !sel.rangeCount) return false;
  const range = sel.getRangeAt(0);
  const textLen = el.textContent?.length ?? 0;
  return range.endOffset === textLen || (range.endContainer === el && range.endOffset === el.childNodes.length);
}
