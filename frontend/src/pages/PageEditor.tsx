import { useCallback, useEffect, useRef, useState } from 'react';
import type { Block, Page, PageChange } from '../types/block';
import type { ClientMessage, ServerMessage } from '../types/messages';
import { createBlock, insertBlockAfter, removeBlock, moveBlock, findBlockById, findParentAndIndex, reorderBlock } from '../store/pageStore';
import { usePageHistory } from '../store/usePageHistory';
import { useBlockKeyboard } from './useBlockKeyboard';
import { ws } from '../services/websocket';
import { compareHLC, createHLCGenerator } from '../services/hlc';
import BlockRenderer from '../components/BlockRenderer';
import SlashMenu from '../components/SlashMenu';
import {
  updateBlockContent, toggleCheck, transformBlock,
  detectMarkdownShortcut, getBlockNumber,
  indentBlock, outdentBlock, mergeBlockContent,
} from './editorHelpers';
import '../blocks/blocks.css';

interface Props {
  page: Page;
  onPageChange: (change: PageChange) => void;
  userId: string;
}

interface SlashMenuState {
  blockId: string;
  position: { top: number; left: number };
  query: string;
}

export default function PageEditor({ page, onPageChange, userId }: Props) {
  const blockRefs = useRef<Map<string, HTMLElement>>(new Map());
  const pendingFocusId = useRef<string | null>(null);
  const pendingSlashMenuId = useRef<string | null>(null);
  const hlcGeneratorRef = useRef(createHLCGenerator(userId));
  const lastAppliedRef = useRef<Map<string, string>>(new Map());
  const [slashMenu, setSlashMenu] = useState<SlashMenuState | null>(null);
  const { save: saveForUndo, undo, redo, reset: resetHistory } = usePageHistory(page, onPageChange);

  const send = useCallback((msg: ClientMessage) => ws.send(msg), []);

  const rememberHLC = useCallback((keys: string[], hlc: string) => {
    for (const key of keys) {
      lastAppliedRef.current.set(key, hlc);
    }
  }, []);

  const shouldApplyMutation = useCallback((keys: string[], hlc: string) => {
    if (keys.length === 0) {
      return true;
    }

    return keys.every((key) => {
      const previous = lastAppliedRef.current.get(key);
      return !previous || compareHLC(previous, hlc) < 0;
    });
  }, []);

  const sendMutation = useCallback((
    build: (hlc: string) => ClientMessage,
    keys: string[],
  ) => {
    const hlc = hlcGeneratorRef.current.next();
    rememberHLC(keys, hlc);
    send(build(hlc));
  }, [rememberHLC, send]);

  const applyRemoteMessage = useCallback((currentPage: Page, msg: ServerMessage): Page => {
    switch (msg.type) {
      case 'block:insert':
        return { ...currentPage, blocks: insertBlockAfter(currentPage.blocks, msg.afterId, msg.block) };
      case 'block:update':
        return { ...currentPage, blocks: updateBlockContent(currentPage.blocks, msg.blockId, msg.content) };
      case 'block:delete':
        return { ...currentPage, blocks: removeBlock(currentPage.blocks, msg.blockId) };
      case 'block:transform':
        return {
          ...currentPage,
          blocks: transformBlock(currentPage.blocks, msg.blockId, msg.blockType, msg.properties),
        };
      case 'block:move':
        return {
          ...currentPage,
          blocks: reorderBlock(currentPage.blocks, msg.blockId, msg.targetId, msg.position),
        };
      case 'block:indent':
        return { ...currentPage, blocks: indentBlock(currentPage.blocks, msg.blockId) };
      case 'block:outdent':
        return { ...currentPage, blocks: outdentBlock(currentPage.blocks, msg.blockId) };
      case 'block:merge':
        return {
          ...currentPage,
          blocks: mergeBlockContent(currentPage.blocks, msg.targetId, msg.sourceId).blocks,
        };
      case 'page:title':
        return { ...currentPage, title: msg.title };
      case 'reject':
        return msg.page;
      default:
        return currentPage;
    }
  }, []);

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
          setSlashMenu({ blockId: id, position: { top: rect.bottom + 4, left: rect.left }, query: '' });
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

  const focusBlockAtOffset = useCallback((id: string, offset: number) => {
    const el = blockRefs.current.get(id);
    if (!el) return;
    el.focus();
    const textNode = el.firstChild;
    if (textNode && textNode.nodeType === Node.TEXT_NODE) {
      const sel = window.getSelection();
      if (sel) {
        const range = document.createRange();
        const safeOffset = Math.min(offset, textNode.textContent?.length ?? 0);
        range.setStart(textNode, safeOffset);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
      }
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
          sendMutation((hlc) => ({ type: 'block:update', blockId: id, content: '', hlc }), [`block:${id}`]);
          sendMutation((hlc) => ({ type: 'block:transform', blockId: id, blockType: 'divider', properties: {}, hlc }), [`block:${id}`]);
          sendMutation((hlc) => ({ type: 'block:insert', afterId: id, block: newBlock, hlc }), [`block:${newBlock.id}`]);
        } else {
          let newBlocks = updateBlockContent(page.blocks, id, shortcut.remaining);
          newBlocks = transformBlock(newBlocks, id, shortcut.type, shortcut.properties);
          onPageChange({ ...page, blocks: newBlocks });
          requestAnimationFrame(() => focusBlock(id, true));
          sendMutation((hlc) => ({ type: 'block:update', blockId: id, content: shortcut.remaining, hlc }), [`block:${id}`]);
          sendMutation((hlc) => ({ type: 'block:transform', blockId: id, blockType: shortcut.type, properties: shortcut.properties ?? {}, hlc }), [`block:${id}`]);
        }
        return;
      }
    }
    onPageChange({ ...page, blocks: updateBlockContent(page.blocks, id, content) });
    sendMutation((hlc) => ({ type: 'block:update', blockId: id, content, hlc }), [`block:${id}`]);
  }, [page, onPageChange, focusBlock, saveForUndo, sendMutation]);

  const handleToggleCheck = useCallback((id: string) => {
    saveForUndo();
    const newBlocks = toggleCheck(page.blocks, id);
    onPageChange({ ...page, blocks: newBlocks });
    const updated = findBlockById(newBlocks, id);
    if (updated) {
      sendMutation((hlc) => ({
        type: 'block:transform',
        blockId: id,
        blockType: updated.type,
        properties: updated.properties,
        hlc,
      }), [`block:${id}`]);
    }
  }, [page, onPageChange, saveForUndo, sendMutation]);

  const handleMoveBlock = useCallback((id: string, direction: 'up' | 'down') => {
    saveForUndo();
    const { parent, index } = findParentAndIndex(page.blocks, id);
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (parent && targetIdx >= 0 && targetIdx < parent.length) {
      const targetId = parent[targetIdx].id;
      sendMutation((hlc) => ({
        type: 'block:move',
        blockId: id,
        targetId,
        position: direction === 'up' ? 'above' : 'below',
        hlc,
      }), [`block:${id}`]);
    }
    onPageChange({ ...page, blocks: moveBlock(page.blocks, id, direction) });
  }, [page, onPageChange, saveForUndo, sendMutation]);

  const handleToggleOpen = useCallback((id: string) => {
    const block = findBlockById(page.blocks, id);
    if (!block || block.type !== 'toggle') return;

    const properties = {
      ...block.properties,
      open: !((block.properties.open as boolean) ?? false),
    };
    onPageChange({ ...page, blocks: transformBlock(page.blocks, id, block.type, properties) });
    sendMutation((hlc) => ({ type: 'block:transform', blockId: id, blockType: block.type, properties, hlc }), [`block:${id}`]);
  }, [page, onPageChange, sendMutation]);

  const handleAddBlock = useCallback((afterId: string) => {
    saveForUndo();
    const newBlock = createBlock('text', '');
    onPageChange({
      ...page,
      blocks: insertBlockAfter(page.blocks, afterId, newBlock),
    });
    pendingSlashMenuId.current = newBlock.id;
    sendMutation((hlc) => ({ type: 'block:insert', afterId, block: newBlock, hlc }), [`block:${newBlock.id}`]);
  }, [page, onPageChange, saveForUndo, sendMutation]);

  const handleReorder = useCallback((sourceId: string, targetId: string, position: 'above' | 'below') => {
    saveForUndo();
    onPageChange({ ...page, blocks: reorderBlock(page.blocks, sourceId, targetId, position) });
    sendMutation((hlc) => ({ type: 'block:move', blockId: sourceId, targetId, position, hlc }), [`block:${sourceId}`]);
  }, [page, onPageChange, saveForUndo, sendMutation]);

  const handleDeleteBlock = useCallback((blockId: string) => {
    saveForUndo();
    if (page.blocks.length === 1 && page.blocks[0]?.id === blockId) {
      onPageChange({
        ...page,
        blocks: transformBlock(updateBlockContent(page.blocks, blockId, ''), blockId, 'text', {}),
      });
      sendMutation((hlc) => ({ type: 'block:update', blockId, content: '', hlc }), [`block:${blockId}`]);
      sendMutation((hlc) => ({ type: 'block:transform', blockId, blockType: 'text', properties: {}, hlc }), [`block:${blockId}`]);
      return;
    }
    onPageChange({ ...page, blocks: removeBlock(page.blocks, blockId) });
    sendMutation((hlc) => ({ type: 'block:delete', blockId, hlc }), [`block:${blockId}`]);
  }, [page, onPageChange, saveForUndo, sendMutation]);

  const handleTransformBlock = useCallback((blockId: string, type: Block['type'], properties?: Record<string, unknown>) => {
    saveForUndo();
    onPageChange({ ...page, blocks: transformBlock(page.blocks, blockId, type, properties) });
    sendMutation((hlc) => ({ type: 'block:transform', blockId, blockType: type, properties: properties ?? {}, hlc }), [`block:${blockId}`]);
    requestAnimationFrame(() => focusBlock(blockId, true));
  }, [page, onPageChange, saveForUndo, sendMutation, focusBlock]);

  const handleKeyDown = useBlockKeyboard({
    page, onPageChange, blockRefs, focusBlock, focusBlockAtOffset,
    handleMoveBlock, saveForUndo, undo, redo, sendMutation,
  });

  const handleSlashMenu = useCallback((blockId: string, rect: DOMRect, query: string | null) => {
    if (query === null) {
      setSlashMenu((current) => (current?.blockId === blockId ? null : current));
      return;
    }
    setSlashMenu({ blockId, position: { top: rect.bottom + 4, left: rect.left }, query });
  }, []);

  const handleSlashSelect = useCallback((blockId: string, type: Block['type'], properties?: Record<string, unknown>) => {
    setSlashMenu(null);
    saveForUndo();
    const newBlocks = transformBlock(updateBlockContent(page.blocks, blockId, ''), blockId, type, properties);
    onPageChange({ ...page, blocks: newBlocks });
    requestAnimationFrame(() => focusBlock(blockId, true));
    sendMutation((hlc) => ({ type: 'block:update', blockId, content: '', hlc }), [`block:${blockId}`]);
    sendMutation((hlc) => ({ type: 'block:transform', blockId, blockType: type, properties: properties ?? {}, hlc }), [`block:${blockId}`]);
  }, [page, onPageChange, focusBlock, saveForUndo, sendMutation]);

  const handleTitleInput = useCallback((e: React.FormEvent<HTMLDivElement>) => {
    const title = e.currentTarget.textContent ?? '';
    onPageChange({ ...page, title });
    sendMutation((hlc) => ({ type: 'page:title', title, hlc }), ['page:title']);
  }, [page, onPageChange, sendMutation]);

  const handleTitleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (page.blocks.length > 0) focusBlock(page.blocks[0].id);
    }
  }, [page.blocks, focusBlock]);

  // Apply remote operations from other users
  useEffect(() => {
    return ws.onMessage((msg: ServerMessage) => {
      if (msg.type === 'init') {
        lastAppliedRef.current.clear();
        return;
      }
      if (msg.type === 'reject') {
        lastAppliedRef.current.clear();
        resetHistory();
        onPageChange(msg.page);
        return;
      }
      if (!('userId' in msg) || msg.userId === userId) return;
      const keys = getMessageKeys(msg);
      if ('hlc' in msg && !shouldApplyMutation(keys, msg.hlc)) {
        return;
      }
      if ('hlc' in msg) {
        rememberHLC(keys, msg.hlc);
      }
      resetHistory();
      onPageChange((currentPage) => applyRemoteMessage(currentPage, msg));
    });
  }, [applyRemoteMessage, onPageChange, rememberHLC, resetHistory, shouldApplyMutation, userId]);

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
          onKeyDown={handleTitleKeyDown}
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
            onToggleOpen={handleToggleOpen}
            onKeyDown={handleKeyDown}
            onSlashMenu={handleSlashMenu}
            registerRef={registerRef}
            onMoveBlock={handleMoveBlock}
            onAddBlock={handleAddBlock}
            onDeleteBlock={handleDeleteBlock}
            onTransformBlock={handleTransformBlock}
            onReorder={handleReorder}
          />
        ))}
      </div>
      {isEmptyPage && (
        <button
          type="button"
          className="empty-page-hint"
          onClick={() => focusBlock(page.blocks[0].id)}
        >
          Click here to start writing, or type / for commands
        </button>
      )}
      {slashMenu && (
        <SlashMenu
          position={slashMenu.position}
          query={slashMenu.query}
          onSelect={(type, properties) => handleSlashSelect(slashMenu.blockId, type, properties)}
          onClose={() => setSlashMenu(null)}
        />
      )}
    </div>
  );
}

function getMessageKeys(msg: ServerMessage): string[] {
  switch (msg.type) {
    case 'block:insert':
      return [`block:${msg.block.id}`];
    case 'block:update':
    case 'block:delete':
    case 'block:transform':
    case 'block:move':
    case 'block:indent':
    case 'block:outdent':
      return [`block:${msg.blockId}`];
    case 'block:merge':
      return [`block:${msg.targetId}`, `block:${msg.sourceId}`];
    case 'page:title':
      return ['page:title'];
    default:
      return [];
  }
}
