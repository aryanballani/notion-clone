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
}

export default function BlockRenderer({ block, onUpdate, onToggleCheck, onKeyDown, onSlashMenu, registerRef }: Props) {
  const renderBlock = () => {
    switch (block.type) {
      case 'heading':
        return <HeadingBlock block={block} onUpdate={onUpdate} onKeyDown={onKeyDown} registerRef={registerRef} />;
      case 'code':
        return <CodeBlock block={block} onUpdate={onUpdate} onKeyDown={onKeyDown} registerRef={registerRef} />;
      case 'todo':
        return <TodoBlock block={block} onUpdate={onUpdate} onToggleCheck={onToggleCheck} onKeyDown={onKeyDown} registerRef={registerRef} />;
      case 'toggle':
        return <ToggleBlock block={block} onUpdate={onUpdate} onToggleCheck={onToggleCheck} onKeyDown={onKeyDown} onSlashMenu={onSlashMenu} registerRef={registerRef} />;
      case 'image':
        return <ImageBlock block={block} />;
      case 'page':
        return <PageLinkBlock block={block} />;
      default:
        return <TextBlock block={block} onUpdate={onUpdate} onKeyDown={onKeyDown} registerRef={registerRef} />;
    }
  };

  return (
    <div className="block-wrapper" data-block-id={block.id}>
      {renderBlock()}
    </div>
  );
}
