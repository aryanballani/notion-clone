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
  onKeyDown: (e: React.KeyboardEvent, block: Block) => void;
  onSlashMenu: (blockId: string, rect: DOMRect) => void;
  registerRef: (id: string, el: HTMLElement | null) => void;
  onMoveBlock: (id: string, direction: 'up' | 'down') => void;
  onAddBlock: (afterId: string) => void;
}

export default function BlockRenderer({ block, blockNumber, onUpdate, onToggleCheck, onKeyDown, onSlashMenu, registerRef, onMoveBlock, onAddBlock }: Props) {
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
        return <ToggleBlock {...shared} onToggleCheck={onToggleCheck} onMoveBlock={onMoveBlock} onAddBlock={onAddBlock} />;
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

  return (
    <div className="block-wrapper" data-block-id={block.id}>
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
