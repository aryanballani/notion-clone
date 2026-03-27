import { useState } from 'react';
import type { Block } from '../types/block';
import TextBlock from '../blocks/TextBlock';
import HeadingBlock from '../blocks/HeadingBlock';
import CodeBlock from '../blocks/CodeBlock';
import TodoBlock from '../blocks/TodoBlock';
import ToggleBlock from '../blocks/ToggleBlock';
import ImageBlock from '../blocks/ImageBlock';
import PageLinkBlock from '../blocks/PageLinkBlock';
import BulletBlock from '../blocks/BulletBlock';
import NumberedBlock from '../blocks/NumberedBlock';
import QuoteBlock from '../blocks/QuoteBlock';
import DividerBlock from '../blocks/DividerBlock';

interface Props {
  block: Block;
  blockNumber?: number;
  onUpdate: (id: string, content: string) => void;
  onToggleCheck: (id: string) => void;
  onToggleOpen: (id: string) => void;
  onKeyDown: (e: React.KeyboardEvent, block: Block) => void;
  onSlashMenu: (blockId: string, rect: DOMRect, query: string | null) => void;
  registerRef: (id: string, el: HTMLElement | null) => void;
  onMoveBlock: (id: string, direction: 'up' | 'down') => void;
  onAddBlock: (afterId: string) => void;
  onDeleteBlock: (id: string) => void;
  onTransformBlock: (id: string, type: Block['type'], properties?: Record<string, unknown>) => void;
  onReorder?: (sourceId: string, targetId: string, position: 'above' | 'below') => void;
}

const TURN_INTO_OPTIONS: Array<{ label: string; type: Block['type']; properties?: Record<string, unknown> }> = [
  { label: 'Text', type: 'text' },
  { label: 'Heading 1', type: 'heading', properties: { level: 1 } },
  { label: 'Heading 2', type: 'heading', properties: { level: 2 } },
  { label: 'Heading 3', type: 'heading', properties: { level: 3 } },
  { label: 'Bullet list', type: 'bullet' },
  { label: 'Numbered list', type: 'numbered' },
  { label: 'To-do', type: 'todo', properties: { checked: false } },
  { label: 'Toggle', type: 'toggle', properties: { open: false } },
  { label: 'Quote', type: 'quote' },
  { label: 'Code', type: 'code' },
  { label: 'Divider', type: 'divider' },
];

export default function BlockRenderer({ block, blockNumber, onUpdate, onToggleCheck, onToggleOpen, onKeyDown, onSlashMenu, registerRef, onMoveBlock, onAddBlock, onDeleteBlock, onTransformBlock, onReorder }: Props) {
  const [dropPosition, setDropPosition] = useState<'above' | 'below' | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const shared = { block, onUpdate, onKeyDown, onSlashMenu, registerRef };

  const renderBlock = () => {
    switch (block.type) {
      case 'heading':
        return <HeadingBlock {...shared} />;
      case 'code':
        return <CodeBlock {...shared} />;
      case 'todo':
        return <TodoBlock {...shared} onToggleCheck={onToggleCheck} />;
      case 'toggle':
        return (
          <ToggleBlock
            {...shared}
            onToggleCheck={onToggleCheck}
            onToggleOpen={onToggleOpen}
            onMoveBlock={onMoveBlock}
            onAddBlock={onAddBlock}
            onDeleteBlock={onDeleteBlock}
            onTransformBlock={onTransformBlock}
            onReorder={onReorder}
          />
        );
      case 'image':
        return <ImageBlock block={block} />;
      case 'page':
        return <PageLinkBlock block={block} />;
      case 'bullet':
        return <BulletBlock {...shared} />;
      case 'numbered':
        return <NumberedBlock {...shared} blockNumber={blockNumber ?? 1} />;
      case 'quote':
        return <QuoteBlock {...shared} />;
      case 'divider':
        return <DividerBlock block={block} onKeyDown={onKeyDown} registerRef={registerRef} />;
      default:
        return <TextBlock {...shared} />;
    }
  };

  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('text/plain', block.id);
    e.dataTransfer.effectAllowed = 'move';
    (e.currentTarget as HTMLElement).closest('.block-wrapper')?.classList.add('dragging');
  };

  const handleDragEnd = (e: React.DragEvent) => {
    (e.currentTarget as HTMLElement).closest('.block-wrapper')?.classList.remove('dragging');
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const rect = e.currentTarget.getBoundingClientRect();
    const midY = rect.top + rect.height / 2;
    setDropPosition(e.clientY < midY ? 'above' : 'below');
  };

  const handleDragLeave = () => {
    setDropPosition(null);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDropPosition(null);
    const sourceId = e.dataTransfer.getData('text/plain');
    if (sourceId && sourceId !== block.id && onReorder) {
      const rect = e.currentTarget.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      const position = e.clientY < midY ? 'above' : 'below';
      onReorder(sourceId, block.id, position);
    }
  };

  const dropClass = dropPosition === 'above' ? ' drop-above' : dropPosition === 'below' ? ' drop-below' : '';

  return (
    <div
      className={`block-wrapper${dropClass}`}
      data-block-id={block.id}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <button
        className="block-add-btn"
        onClick={(e) => { e.stopPropagation(); onAddBlock(block.id); }}
        tabIndex={-1}
        aria-label="Add block below"
      >
        +
      </button>
      <button
        className="block-menu-btn"
        onClick={(e) => {
          e.stopPropagation();
          setMenuOpen((open) => !open);
        }}
        tabIndex={-1}
        aria-label="Open block menu"
      >
        ⋮
      </button>
      <div
        className="block-drag-handle"
        draggable
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => e.stopPropagation()}
        role="button"
        tabIndex={-1}
        aria-label="Drag to reorder"
      >
        ⋮⋮
      </div>
      {menuOpen && (
        <div
          className="block-menu"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="block-menu-item"
            onClick={() => {
              onAddBlock(block.id);
              setMenuOpen(false);
            }}
          >
            Add block below
          </button>
          <button
            type="button"
            className="block-menu-item"
            onClick={() => {
              onMoveBlock(block.id, 'up');
              setMenuOpen(false);
            }}
          >
            Move up
          </button>
          <button
            type="button"
            className="block-menu-item"
            onClick={() => {
              onMoveBlock(block.id, 'down');
              setMenuOpen(false);
            }}
          >
            Move down
          </button>
          <div className="block-menu-section-label">Turn into</div>
          {TURN_INTO_OPTIONS.map((option) => (
            <button
              key={option.label}
              type="button"
              className="block-menu-item"
              onClick={() => {
                onTransformBlock(block.id, option.type, option.properties);
                setMenuOpen(false);
              }}
            >
              {option.label}
            </button>
          ))}
          <button
            type="button"
            className="block-menu-item block-menu-item-danger"
            onClick={() => {
              onDeleteBlock(block.id);
              setMenuOpen(false);
            }}
          >
            Delete
          </button>
        </div>
      )}
      {renderBlock()}
    </div>
  );
}
