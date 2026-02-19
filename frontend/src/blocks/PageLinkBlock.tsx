import type { Block } from '../types/block';

interface Props {
  block: Block;
}

export default function PageLinkBlock({ block }: Props) {
  return (
    <div className="block-page-link">
      <span className="block-page-link-icon">&#128196;</span>
      <span className="block-page-link-text">{block.content || 'Untitled'}</span>
    </div>
  );
}
