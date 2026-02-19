import type { Block } from '../types/block';
import TextBlock from '../blocks/TextBlock';
import HeadingBlock from '../blocks/HeadingBlock';
import CodeBlock from '../blocks/CodeBlock';
import TodoBlock from '../blocks/TodoBlock';
import ToggleBlock from '../blocks/ToggleBlock';
import ImageBlock from '../blocks/ImageBlock';
import PageLinkBlock from '../blocks/PageLinkBlock';

interface Props {
  block: Block;
  onUpdate: (id: string, content: string) => void;
  onToggleCheck: (id: string) => void;
  onKeyDown: (e: React.KeyboardEvent, block: Block) => void;
  onSlashMenu: (blockId: string, rect: DOMRect) => void;
  registerRef: (id: string, el: HTMLElement | null) => void;
  onMoveBlock: (id: string, direction: 'up' | 'down') => void;
}

export default function BlockRenderer({ block, onUpdate, onToggleCheck, onKeyDown, onSlashMenu, registerRef, onMoveBlock }: Props) {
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
        return <ToggleBlock {...shared} onToggleCheck={onToggleCheck} onMoveBlock={onMoveBlock} />;
      case 'image':
        return <ImageBlock block={block} />;
      case 'page':
        return <PageLinkBlock block={block} />;
      default:
        return <TextBlock {...shared} />;
    }
  };

  return (
    <div className="block-wrapper" data-block-id={block.id}>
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
