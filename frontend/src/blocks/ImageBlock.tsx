import type { Block } from '../types/block';

interface Props {
  block: Block;
}

export default function ImageBlock({ block }: Props) {
  return (
    <div className="block-image">
      {block.content ? (
        <img src={block.content} alt="" className="block-image-img" />
      ) : (
        <div className="block-image-placeholder">
          <span>Add an image</span>
        </div>
      )}
    </div>
  );
}
