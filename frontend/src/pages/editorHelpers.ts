import type { Block, BlockType } from '../types/block';

export function updateBlockContent(blocks: Block[], id: string, content: string): Block[] {
  return blocks.map((block) => {
    if (block.id === id) return { ...block, content };
    return { ...block, children: updateBlockContent(block.children, id, content) };
  });
}

export function toggleCheck(blocks: Block[], id: string): Block[] {
  return blocks.map((block) => {
    if (block.id === id && block.type === 'todo') {
      return { ...block, properties: { ...block.properties, checked: !block.properties.checked } };
    }
    return { ...block, children: toggleCheck(block.children, id) };
  });
}

export function transformBlock(
  blocks: Block[],
  id: string,
  type: Block['type'],
  properties?: Record<string, unknown>,
): Block[] {
  return blocks.map((block) => {
    if (block.id === id) {
      return {
        ...block,
        type,
        properties: properties ?? getDefaultProps(type),
      };
    }
    return { ...block, children: transformBlock(block.children, id, type, properties) };
  });
}

export function getDefaultProps(type: Block['type']): Record<string, unknown> {
  switch (type) {
    case 'heading': return { level: 1 };
    case 'todo': return { checked: false };
    case 'toggle': return { open: false };
    default: return {};
  }
}

export function flattenBlockIds(blocks: Block[]): string[] {
  const ids: string[] = [];
  for (const block of blocks) {
    ids.push(block.id);
    ids.push(...flattenBlockIds(block.children));
  }
  return ids;
}

export function isAtStart(sel: Selection, el: HTMLElement | undefined): boolean {
  if (!el || !sel.rangeCount) return false;
  const range = sel.getRangeAt(0);
  return range.startOffset === 0 && (range.startContainer === el || range.startContainer === el.firstChild);
}

export function isAtEnd(sel: Selection, el: HTMLElement | undefined): boolean {
  if (!el || !sel.rangeCount) return false;
  const range = sel.getRangeAt(0);
  const textLen = el.textContent?.length ?? 0;
  return range.endOffset === textLen || (range.endContainer === el && range.endOffset === el.childNodes.length);
}

interface MarkdownShortcut {
  type: BlockType;
  properties?: Record<string, unknown>;
  remaining: string;
}

export function detectMarkdownShortcut(content: string): MarkdownShortcut | null {
  if (content.startsWith('### ')) return { type: 'heading', properties: { level: 3 }, remaining: content.slice(4) };
  if (content.startsWith('## ')) return { type: 'heading', properties: { level: 2 }, remaining: content.slice(3) };
  if (content.startsWith('# ')) return { type: 'heading', properties: { level: 1 }, remaining: content.slice(2) };
  if (content.startsWith('- ') || content.startsWith('* ')) return { type: 'bullet', remaining: content.slice(2) };
  if (/^\d+\. /.test(content)) return { type: 'numbered', remaining: content.replace(/^\d+\. /, '') };
  if (content.startsWith('[x] ')) return { type: 'todo', properties: { checked: true }, remaining: content.slice(4) };
  if (content.startsWith('[] ')) return { type: 'todo', properties: { checked: false }, remaining: content.slice(3) };
  if (content.startsWith('> ')) return { type: 'quote', remaining: content.slice(2) };
  if (content === '--- ') return { type: 'divider', remaining: '' };
  return null;
}

export function mergeBlockContent(
  blocks: Block[],
  targetId: string,
  sourceId: string,
): { blocks: Block[]; cursorOffset: number } {
  const target = findBlockInTree(blocks, targetId);
  const source = findBlockInTree(blocks, sourceId);
  if (!target || !source) return { blocks, cursorOffset: 0 };
  const cursorOffset = target.content.length;
  let merged = updateBlockContent(blocks, targetId, target.content + source.content);
  merged = removeBlockFromTree(merged, sourceId);
  return { blocks: merged, cursorOffset };
}

function findBlockInTree(blocks: Block[], id: string): Block | undefined {
  for (const b of blocks) {
    if (b.id === id) return b;
    const found = findBlockInTree(b.children, id);
    if (found) return found;
  }
  return undefined;
}

function removeBlockFromTree(blocks: Block[], id: string): Block[] {
  return blocks
    .filter((b) => b.id !== id)
    .map((b) => ({ ...b, children: removeBlockFromTree(b.children, id) }));
}

export function getBlockNumber(siblings: Block[], index: number): number {
  let num = 1;
  for (let i = index - 1; i >= 0; i--) {
    if (siblings[i].type === 'numbered') num++;
    else break;
  }
  return num;
}

export function indentBlock(blocks: Block[], id: string): Block[] {
  for (let i = 0; i < blocks.length; i++) {
    if (blocks[i].id === id) {
      if (i === 0) return blocks;
      const block = blocks[i];
      const newBlocks = [...blocks];
      newBlocks.splice(i, 1);
      newBlocks[i - 1] = {
        ...newBlocks[i - 1],
        children: [...newBlocks[i - 1].children, block],
      };
      return newBlocks;
    }
    const newChildren = indentBlock(blocks[i].children, id);
    if (newChildren !== blocks[i].children) {
      return blocks.map((b, idx) => idx === i ? { ...b, children: newChildren } : b);
    }
  }
  return blocks;
}

export function outdentBlock(blocks: Block[], id: string): Block[] {
  if (blocks.some((b) => b.id === id)) return blocks;
  for (let i = 0; i < blocks.length; i++) {
    const childIdx = blocks[i].children.findIndex((c) => c.id === id);
    if (childIdx !== -1) {
      const block = blocks[i].children[childIdx];
      const newChildren = blocks[i].children.filter((_, idx) => idx !== childIdx);
      const newBlocks = [...blocks];
      newBlocks[i] = { ...newBlocks[i], children: newChildren };
      newBlocks.splice(i + 1, 0, block);
      return newBlocks;
    }
    const newGrandchildren = outdentBlock(blocks[i].children, id);
    if (newGrandchildren !== blocks[i].children) {
      return blocks.map((b, idx) => idx === i ? { ...b, children: newGrandchildren } : b);
    }
  }
  return blocks;
}
