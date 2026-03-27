import type { Block } from '../types/block';
import EditableBlock from './EditableBlock';

interface Props {
  block: Block;
  onUpdate: (id: string, content: string) => void;
  onKeyDown: (e: React.KeyboardEvent, block: Block) => void;
  onSlashMenu: (blockId: string, rect: DOMRect, query: string | null) => void;
  registerRef: (id: string, el: HTMLElement | null) => void;
}

export default function HeadingBlock({ block, onUpdate, onKeyDown, onSlashMenu, registerRef }: Props) {
  const level = (block.properties.level as number) ?? 1;
  const className = `block-content block-heading block-heading-${level}`;
  const style =
    level === 1
      ? { fontSize: '30px', fontWeight: 700, lineHeight: 1.2 }
      : level === 2
        ? { fontSize: '24px', fontWeight: 600, lineHeight: 1.25 }
        : { fontSize: '20px', fontWeight: 600, lineHeight: 1.3 };

  return (
    <EditableBlock
      block={block}
      className={className}
      placeholder={`Heading ${level}`}
      style={style}
      onUpdate={onUpdate}
      onKeyDown={onKeyDown}
      onSlashMenu={onSlashMenu}
      registerRef={registerRef}
    />
  );
}
