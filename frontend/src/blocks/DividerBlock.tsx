import type { Block } from '../types/block';

interface Props {
  block: Block;
  onKeyDown: (e: React.KeyboardEvent, block: Block) => void;
  registerRef: (id: string, el: HTMLElement | null) => void;
}

export default function DividerBlock({ block, onKeyDown, registerRef }: Props) {
  return (
    <div
      ref={(el) => registerRef(block.id, el)}
      className="block-divider"
      tabIndex={-1}
      onKeyDown={(e) => onKeyDown(e, block)}
      data-block-id={block.id}
    >
      <hr className="block-divider-line" />
    </div>
  );
}
