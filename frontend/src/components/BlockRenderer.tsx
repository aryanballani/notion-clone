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
  onSlashMenu: (blockId: string, rect: DOMRect) => void;
  registerRef: (id: string, el: HTMLElement | null) => void;
  onMoveBlock: (id: string, direction: 'up' | 'down') => void;
  onAddBlock: (afterId: string) => void;
  onReorder?: (sourceId: string, targetId: string, position: 'above' | 'below') => void;
}

export default function BlockRenderer({ block, blockNumber, onUpdate, onToggleCheck, onToggleOpen, onKeyDown, onSlashMenu, registerRef, onMoveBlock, onAddBlock, onReorder }: Props) {
  const [dropPosition, setDropPosition] = useState<'above' | 'below' | null>(null);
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
        return <ToggleBlock {...shared} onToggleCheck={onToggleCheck} onToggleOpen={onToggleOpen} onMoveBlock={onMoveBlock} onAddBlock={onAddBlock} />;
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
        &#x2807;
      </div>
      {renderBlock()}
    </div>
  );
}
