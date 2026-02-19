import type { Block } from '../types/block';

interface Props {
  block: Block;
  onUpdate: (id: string, content: string) => void;
  onKeyDown: (e: React.KeyboardEvent, block: Block) => void;
  registerRef: (id: string, el: HTMLElement | null) => void;
}

export default function HeadingBlock({ block, onUpdate, onKeyDown, registerRef }: Props) {
  const level = (block.properties.level as number) ?? 1;
  const className = `block-content block-heading block-heading-${level}`;

  return (
    <div
      ref={(el) => registerRef(block.id, el)}
      className={className}
      contentEditable
      suppressContentEditableWarning
      data-block-id={block.id}
      onInput={(e) => onUpdate(block.id, e.currentTarget.textContent ?? '')}
      onKeyDown={(e) => onKeyDown(e, block)}
      data-placeholder={`Heading ${level}`}
    >
      {block.content}
    </div>
  );
}
