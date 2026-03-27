import type { Block } from '../types/block';
import EditableBlock from './EditableBlock';

interface Props {
  block: Block;
  blockNumber: number;
  onUpdate: (id: string, content: string) => void;
  onKeyDown: (e: React.KeyboardEvent, block: Block) => void;
  onSlashMenu: (blockId: string, rect: DOMRect, query: string | null) => void;
  registerRef: (id: string, el: HTMLElement | null) => void;
}

export default function NumberedBlock({ block, blockNumber, onUpdate, onKeyDown, onSlashMenu, registerRef }: Props) {
  return (
    <div className="block-numbered">
      <span className="block-numbered-marker">{blockNumber}.</span>
      <EditableBlock
        block={block}
        className="block-content block-numbered-text"
        placeholder="List item"
        onUpdate={onUpdate}
        onKeyDown={onKeyDown}
        onSlashMenu={onSlashMenu}
        registerRef={registerRef}
      />
    </div>
  );
}
