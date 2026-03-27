import type { Block } from '../types/block';
import BlockRenderer from '../components/BlockRenderer';
import EditableBlock from './EditableBlock';

interface Props {
  block: Block;
  onUpdate: (id: string, content: string) => void;
  onToggleCheck: (id: string) => void;
  onToggleOpen: (id: string) => void;
  onKeyDown: (e: React.KeyboardEvent, block: Block) => void;
  onSlashMenu: (blockId: string, rect: DOMRect, query: string | null) => void;
  registerRef: (id: string, el: HTMLElement | null) => void;
  onMoveBlock: (id: string, direction: 'up' | 'down') => void;
  onAddBlock: (afterId: string) => void;
  onDeleteBlock: (id: string) => void;
  onTransformBlock: (id: string, type: Block['type'], properties?: Record<string, unknown>) => void;
  onReorder?: (sourceId: string, targetId: string, position: 'above' | 'below') => void;
}

export default function ToggleBlock({ block, onUpdate, onToggleCheck, onToggleOpen, onKeyDown, onSlashMenu, registerRef, onMoveBlock, onAddBlock, onDeleteBlock, onTransformBlock, onReorder }: Props) {
  const open = (block.properties.open as boolean) ?? false;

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
        <EditableBlock
          block={block}
          className="block-content block-toggle-text"
          placeholder="Toggle"
          onUpdate={onUpdate}
          onKeyDown={onKeyDown}
          onSlashMenu={onSlashMenu}
          registerRef={registerRef}
        />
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
                onDeleteBlock={onDeleteBlock}
                onTransformBlock={onTransformBlock}
                onReorder={onReorder}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
