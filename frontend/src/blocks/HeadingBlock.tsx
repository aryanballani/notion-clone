import type { Block } from '../types/block';

interface Props {
  block: Block;
  onUpdate: (id: string, content: string) => void;
  onKeyDown: (e: React.KeyboardEvent, block: Block) => void;
  onSlashMenu: (blockId: string, rect: DOMRect) => void;
  registerRef: (id: string, el: HTMLElement | null) => void;
}

export default function HeadingBlock({ block, onUpdate, onKeyDown, onSlashMenu, registerRef }: Props) {
  const level = (block.properties.level as number) ?? 1;
  const className = `block-content block-heading block-heading-${level}`;

  const handleInput = (e: React.FormEvent<HTMLDivElement>) => {
    const text = e.currentTarget.textContent ?? '';
    onUpdate(block.id, text);
    if (text === '/') {
      const rect = e.currentTarget.getBoundingClientRect();
      onSlashMenu(block.id, rect);
    }
  };

  return (
    <div
      ref={(el) => registerRef(block.id, el)}
      className={className}
      contentEditable
      suppressContentEditableWarning
      data-block-id={block.id}
      onInput={handleInput}
      onKeyDown={(e) => onKeyDown(e, block)}
      data-placeholder={`Heading ${level}`}
    >
      {block.content}
    </div>
  );
}
