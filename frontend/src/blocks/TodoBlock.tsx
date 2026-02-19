import type { Block } from '../types/block';

interface Props {
  block: Block;
  onUpdate: (id: string, content: string) => void;
  onToggleCheck: (id: string) => void;
  onKeyDown: (e: React.KeyboardEvent, block: Block) => void;
  registerRef: (id: string, el: HTMLElement | null) => void;
}

export default function TodoBlock({ block, onUpdate, onToggleCheck, onKeyDown, registerRef }: Props) {
  const checked = block.properties.checked as boolean;

  return (
    <div className="block-todo">
      <input
        type="checkbox"
        className="block-todo-checkbox"
        checked={checked}
        onChange={() => onToggleCheck(block.id)}
      />
      <div
        ref={(el) => registerRef(block.id, el)}
        className={`block-content block-todo-text ${checked ? 'block-todo-checked' : ''}`}
        contentEditable
        suppressContentEditableWarning
        data-block-id={block.id}
        onInput={(e) => onUpdate(block.id, e.currentTarget.textContent ?? '')}
        onKeyDown={(e) => onKeyDown(e, block)}
        data-placeholder="To-do"
      >
        {block.content}
      </div>
    </div>
  );
}
