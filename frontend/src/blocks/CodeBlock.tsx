import type { Block } from '../types/block';

interface Props {
  block: Block;
  onUpdate: (id: string, content: string) => void;
  onKeyDown: (e: React.KeyboardEvent, block: Block) => void;
  onSlashMenu: (blockId: string, rect: DOMRect) => void;
  registerRef: (id: string, el: HTMLElement | null) => void;
}

export default function CodeBlock({ block, onUpdate, onKeyDown, onSlashMenu, registerRef }: Props) {
  const handleInput = (e: React.FormEvent<HTMLElement>) => {
    const text = e.currentTarget.textContent ?? '';
    onUpdate(block.id, text);
    if (text === '/') {
      const rect = e.currentTarget.getBoundingClientRect();
      onSlashMenu(block.id, rect);
    }
  };

  return (
    <pre className="block-code">
      <code
        ref={(el) => registerRef(block.id, el)}
        className="block-content"
        contentEditable
        suppressContentEditableWarning
        data-block-id={block.id}
        onInput={handleInput}
        onKeyDown={(e) => onKeyDown(e, block)}
        data-placeholder="Code..."
      >
        {block.content}
      </code>
    </pre>
  );
}
