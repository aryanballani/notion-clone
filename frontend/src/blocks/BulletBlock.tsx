import type { Block } from '../types/block';

interface Props {
  block: Block;
  onUpdate: (id: string, content: string) => void;
  onKeyDown: (e: React.KeyboardEvent, block: Block) => void;
  onSlashMenu: (blockId: string, rect: DOMRect) => void;
  registerRef: (id: string, el: HTMLElement | null) => void;
}

export default function BulletBlock({ block, onUpdate, onKeyDown, onSlashMenu, registerRef }: Props) {
  const handleInput = (e: React.FormEvent<HTMLDivElement>) => {
    const text = e.currentTarget.textContent ?? '';
    onUpdate(block.id, text);
    if (text === '/') {
      const rect = e.currentTarget.getBoundingClientRect();
      onSlashMenu(block.id, rect);
    }
  };

  return (
    <div className="block-bullet">
      <span className="block-bullet-marker">•</span>
      <div
        ref={(el) => registerRef(block.id, el)}
        className="block-content block-bullet-text"
        contentEditable
        suppressContentEditableWarning
        data-block-id={block.id}
        onInput={handleInput}
        onKeyDown={(e) => onKeyDown(e, block)}
        data-placeholder="List item"
      >
        {block.content}
      </div>
    </div>
  );
}
