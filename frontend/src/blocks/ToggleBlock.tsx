import type { Block } from '../types/block';
import BlockRenderer from '../components/BlockRenderer';

interface Props {
  block: Block;
  onUpdate: (id: string, content: string) => void;
  onToggleCheck: (id: string) => void;
  onToggleOpen: (id: string) => void;
  onKeyDown: (e: React.KeyboardEvent, block: Block) => void;
  onSlashMenu: (blockId: string, rect: DOMRect) => void;
  registerRef: (id: string, el: HTMLElement | null) => void;
  onMoveBlock: (id: string, direction: 'up' | 'down') => void;
  onAddBlock: (afterId: string) => void;
}

export default function ToggleBlock({ block, onUpdate, onToggleCheck, onToggleOpen, onKeyDown, onSlashMenu, registerRef, onMoveBlock, onAddBlock }: Props) {
  const open = (block.properties.open as boolean) ?? false;

  const handleInput = (e: React.FormEvent<HTMLDivElement>) => {
    const text = e.currentTarget.textContent ?? '';
    onUpdate(block.id, text);
    if (text === '/') {
      const rect = e.currentTarget.getBoundingClientRect();
      onSlashMenu(block.id, rect);
    }
  };

  return (
    <div className="block-toggle">
      <div className="block-toggle-header">
        <button
          className={`block-toggle-arrow ${open ? 'open' : ''}`}
          onClick={() => onToggleOpen(block.id)}
          aria-label={open ? 'Collapse' : 'Expand'}
        >
          &#9654;
        </button>
        <div
          ref={(el) => registerRef(block.id, el)}
          className="block-content block-toggle-text"
          contentEditable
          suppressContentEditableWarning
          data-block-id={block.id}
          onInput={handleInput}
          onKeyDown={(e) => onKeyDown(e, block)}
          data-placeholder="Toggle"
        >
          {block.content}
        </div>
      </div>
      {block.children.length > 0 && (
        <div className={`block-toggle-children-grid ${open ? 'open' : ''}`}>
          <div className="block-toggle-children-inner">
            {block.children.map((child) => (
              <BlockRenderer
                key={child.id}
                block={child}
                onUpdate={onUpdate}
                onToggleCheck={onToggleCheck}
                onToggleOpen={onToggleOpen}
                onKeyDown={onKeyDown}
                onSlashMenu={onSlashMenu}
                registerRef={registerRef}
                onMoveBlock={onMoveBlock}
                onAddBlock={onAddBlock}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
