import type { Block } from '../types/block';

interface Props {
  block: Block;
  onUpdate: (id: string, content: string) => void;
  onKeyDown: (e: React.KeyboardEvent, block: Block) => void;
  registerRef: (id: string, el: HTMLElement | null) => void;
}

export default function TextBlock({ block, onUpdate, onKeyDown, registerRef }: Props) {
  return (
    <div
      ref={(el) => registerRef(block.id, el)}
      className="block-content block-text"
      contentEditable
      suppressContentEditableWarning
      data-block-id={block.id}
      onInput={(e) => onUpdate(block.id, e.currentTarget.textContent ?? '')}
      onKeyDown={(e) => onKeyDown(e, block)}
      data-placeholder="Type '/' for commands..."
    >
      {block.content}
    </div>
  );
}
