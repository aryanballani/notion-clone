import { useCallback, useRef } from 'react';
import type { Block, Page } from '../types/block';
import BlockRenderer from '../components/BlockRenderer';
import '../blocks/blocks.css';

interface Props {
  page: Page;
  onPageChange: (page: Page) => void;
}

export default function PageEditor({ page, onPageChange }: Props) {
  const blockRefs = useRef<Map<string, HTMLElement>>(new Map());

  const registerRef = useCallback((id: string, el: HTMLElement | null) => {
    if (el) {
      blockRefs.current.set(id, el);
    } else {
      blockRefs.current.delete(id);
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

  const handleKeyDown = useCallback((_e: React.KeyboardEvent, _block: Block) => {
    // CRUD handlers will be added in Task 3
  }, []);

  const handleSlashMenu = useCallback((_blockId: string, _rect: DOMRect) => {
    // Slash menu will be added in Task 4
  }, []);

  const handleTitleInput = useCallback((e: React.FormEvent<HTMLDivElement>) => {
    onPageChange({ ...page, title: e.currentTarget.textContent ?? '' });
  }, [page, onPageChange]);

  return (
    <div className="main-content">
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
          />
        ))}
      </div>
    </div>
  );
}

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
