import type { Block } from '../types/block';

interface Props {
  block: Block;
  onUpdate: (id: string, content: string) => void;
  onToggleCheck: (id: string) => void;
  onKeyDown: (e: React.KeyboardEvent, block: Block) => void;
  onSlashMenu: (blockId: string, rect: DOMRect) => void;
  registerRef: (id: string, el: HTMLElement | null) => void;
}

export default function TodoBlock({ block, onUpdate, onToggleCheck, onKeyDown, onSlashMenu, registerRef }: Props) {
  const checked = block.properties.checked as boolean;

  const handleInput = (e: React.FormEvent<HTMLDivElement>) => {
    const text = e.currentTarget.textContent ?? '';
    onUpdate(block.id, text);
    if (text === '/') {
      const rect = e.currentTarget.getBoundingClientRect();
      onSlashMenu(block.id, rect);
    }
  };

  return (
    <div className="block-todo">
      <div
        className={`block-todo-checkbox ${checked ? 'checked' : ''}`}
        onClick={() => onToggleCheck(block.id)}
        role="checkbox"
        aria-checked={checked}
        tabIndex={-1}
      />
      <div
        ref={(el) => registerRef(block.id, el)}
        className={`block-content block-todo-text ${checked ? 'block-todo-checked' : ''}`}
        contentEditable
        suppressContentEditableWarning
        data-block-id={block.id}
        onInput={handleInput}
        onKeyDown={(e) => onKeyDown(e, block)}
        data-placeholder="To-do"
      >
        {block.content}
      </div>
    </div>
  );
}
