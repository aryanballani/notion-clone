import type { Block } from '../types/block';
import EditableBlock from './EditableBlock';

interface Props {
  block: Block;
  onUpdate: (id: string, content: string) => void;
  onKeyDown: (e: React.KeyboardEvent, block: Block) => void;
  onSlashMenu: (blockId: string, rect: DOMRect, query: string | null) => void;
  registerRef: (id: string, el: HTMLElement | null) => void;
}

export default function TextBlock({ block, onUpdate, onKeyDown, onSlashMenu, registerRef }: Props) {
  return (
    <EditableBlock
      block={block}
      className="block-content block-text"
      placeholder="Type '/' for commands..."
      onUpdate={onUpdate}
      onKeyDown={onKeyDown}
      onSlashMenu={onSlashMenu}
      registerRef={registerRef}
    />
  );
}
