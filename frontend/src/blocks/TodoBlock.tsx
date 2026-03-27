import type { Block } from '../types/block';
import EditableBlock from './EditableBlock';

interface Props {
  block: Block;
  onUpdate: (id: string, content: string) => void;
  onToggleCheck: (id: string) => void;
  onKeyDown: (e: React.KeyboardEvent, block: Block) => void;
  onSlashMenu: (blockId: string, rect: DOMRect, query: string | null) => void;
  registerRef: (id: string, el: HTMLElement | null) => void;
}

export default function TodoBlock({ block, onUpdate, onToggleCheck, onKeyDown, onSlashMenu, registerRef }: Props) {
  const checked = block.properties.checked as boolean;

  return (
    <div className="block-todo">
      <div
        className={`block-todo-checkbox ${checked ? 'checked' : ''}`}
        onClick={() => onToggleCheck(block.id)}
        role="checkbox"
        aria-checked={checked}
        tabIndex={-1}
      />
      <EditableBlock
        block={block}
        className={`block-content block-todo-text ${checked ? 'block-todo-checked' : ''}`}
        placeholder="To-do"
        onUpdate={onUpdate}
        onKeyDown={onKeyDown}
        onSlashMenu={onSlashMenu}
        registerRef={registerRef}
      />
    </div>
  );
}
