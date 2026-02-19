import { v4 as uuidv4 } from 'uuid';
import type { Block, BlockType, Page } from '../types/block';

export function createBlock(type: BlockType = 'text', content = ''): Block {
  return {
    id: uuidv4(),
    type,
    content,
    children: [],
    properties: getDefaultProperties(type),
  };
}

function getDefaultProperties(type: BlockType): Record<string, unknown> {
  switch (type) {
    case 'heading':
      return { level: 1 };
    case 'todo':
      return { checked: false };
    case 'toggle':
      return { open: false };
    default:
      return {};
  }
}

export function createPage(title = 'Untitled'): Page {
  return {
    id: uuidv4(),
    title,
    blocks: [createBlock('text', '')],
  };
}

// --- Block tree operations ---

export function findBlockById(
  blocks: Block[],
  id: string,
): Block | undefined {
  for (const block of blocks) {
    if (block.id === id) return block;
    const found = findBlockById(block.children, id);
    if (found) return found;
  }
  return undefined;
}

export function findParentAndIndex(
  blocks: Block[],
  id: string,
): { parent: Block[] | null; index: number } {
  for (let i = 0; i < blocks.length; i++) {
    if (blocks[i].id === id) {
      return { parent: blocks, index: i };
    }
    const result = findParentAndIndex(blocks[i].children, id);
    if (result.parent) return result;
  }
  return { parent: null, index: -1 };
}

export function insertBlockAfter(
  blocks: Block[],
  afterId: string,
  newBlock: Block,
): Block[] {
  return blocks.flatMap((block) => {
    if (block.id === afterId) {
      return [block, newBlock];
    }
    return [{ ...block, children: insertBlockAfter(block.children, afterId, newBlock) }];
  });
}

export function removeBlock(blocks: Block[], id: string): Block[] {
  return blocks
    .filter((block) => block.id !== id)
    .map((block) => ({
      ...block,
      children: removeBlock(block.children, id),
    }));
}

export function updateBlock(
  blocks: Block[],
  id: string,
  updates: Partial<Pick<Block, 'content' | 'type' | 'properties'>>,
): Block[] {
  return blocks.map((block) => {
    if (block.id === id) {
      return { ...block, ...updates };
    }
    return { ...block, children: updateBlock(block.children, id, updates) };
  });
}

export function moveBlock(
  blocks: Block[],
  id: string,
  direction: 'up' | 'down',
): Block[] {
  const idx = blocks.findIndex((b) => b.id === id);
  if (idx === -1) {
    return blocks.map((b) => ({
      ...b,
      children: moveBlock(b.children, id, direction),
    }));
  }
  const newBlocks = [...blocks];
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= newBlocks.length) return newBlocks;
  [newBlocks[idx], newBlocks[targetIdx]] = [newBlocks[targetIdx], newBlocks[idx]];
  return newBlocks;
}

export function reorderBlock(
  blocks: Block[],
  sourceId: string,
  targetId: string,
  position: 'above' | 'below',
): Block[] {
  const sourceBlock = findBlockById(blocks, sourceId);
  if (!sourceBlock || sourceId === targetId) return blocks;
  const withoutSource = removeBlock(blocks, sourceId);
  return insertAtTarget(withoutSource, targetId, sourceBlock, position);
}

function insertAtTarget(
  blocks: Block[],
  targetId: string,
  toInsert: Block,
  position: 'above' | 'below',
): Block[] {
  const result: Block[] = [];
  for (const block of blocks) {
    if (block.id === targetId) {
      if (position === 'above') {
        result.push(toInsert, block);
      } else {
        result.push(block, toInsert);
      }
    } else {
      result.push({
        ...block,
        children: insertAtTarget(block.children, targetId, toInsert, position),
      });
    }
  }
  return result;
}

// --- Mock data ---

export function createMockPage(): Page {
  return {
    id: uuidv4(),
    title: 'Welcome to Nootion',
    blocks: [
      {
        ...createBlock('heading', 'Welcome to Nootion'),
        properties: { level: 1 },
      },
      createBlock('text', 'A real-time collaborative workspace built by Team Raven for CPSC 416.'),
      {
        ...createBlock('heading', 'Features'),
        properties: { level: 2 },
      },
      {
        ...createBlock('todo', 'Block-based editing'),
        properties: { checked: true },
      },
      {
        ...createBlock('todo', 'Multiple block types'),
        properties: { checked: true },
      },
      {
        ...createBlock('todo', 'Real-time collaboration'),
        properties: { checked: false },
      },
      createBlock('code', 'console.log("Hello, Nootion!");'),
      {
        ...createBlock('toggle', 'Click to expand'),
        children: [
          createBlock('text', 'This is nested content inside a toggle block.'),
        ],
      },
    ],
  };
}
