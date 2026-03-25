import type { Block, BlockType, Page } from './block';

// --- Client → Server ---

export type ClientMessage =
  | { type: 'block:insert'; afterId: string; block: Block }
  | { type: 'block:update'; blockId: string; content: string }
  | { type: 'block:delete'; blockId: string }
  | { type: 'block:transform'; blockId: string; blockType: BlockType; properties: Record<string, unknown> }
  | { type: 'block:move'; blockId: string; targetId: string; position: 'above' | 'below' }
  | { type: 'block:indent'; blockId: string }
  | { type: 'block:outdent'; blockId: string }
  | { type: 'block:merge'; targetId: string; sourceId: string }
  | { type: 'page:title'; title: string }
  | { type: 'presence:cursor'; blockId: string; offset: number }
  | { type: 'presence:selection'; blockId: string; start: number; end: number };

// --- Server → Client ---

export interface RemoteUser {
  id: string;
  name: string;
  color: string;
}

export type ServerMessage =
  | { type: 'init'; page: Page; users: RemoteUser[] }
  | { type: 'block:insert'; userId: string; afterId: string; block: Block }
  | { type: 'block:update'; userId: string; blockId: string; content: string }
  | { type: 'block:delete'; userId: string; blockId: string }
  | { type: 'block:transform'; userId: string; blockId: string; blockType: BlockType; properties: Record<string, unknown> }
  | { type: 'block:move'; userId: string; blockId: string; targetId: string; position: 'above' | 'below' }
  | { type: 'block:indent'; userId: string; blockId: string }
  | { type: 'block:outdent'; userId: string; blockId: string }
  | { type: 'block:merge'; userId: string; targetId: string; sourceId: string }
  | { type: 'page:title'; userId: string; title: string }
  | { type: 'presence:cursor'; userId: string; blockId: string; offset: number }
  | { type: 'presence:selection'; userId: string; blockId: string; start: number; end: number }
  | { type: 'user:join'; user: RemoteUser }
  | { type: 'user:leave'; userId: string };
