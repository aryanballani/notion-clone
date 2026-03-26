import type { Block, BlockType, Page } from './block';

// --- Client → Server ---

type MutatingClientMessage = { hlc: string };
type MutatingServerMessage = { userId: string; hlc: string };

export type ClientMessage =
  | ({ type: 'block:insert'; afterId: string; block: Block } & MutatingClientMessage)
  | ({ type: 'block:update'; blockId: string; content: string } & MutatingClientMessage)
  | ({ type: 'block:delete'; blockId: string } & MutatingClientMessage)
  | ({ type: 'block:transform'; blockId: string; blockType: BlockType; properties: Record<string, unknown> } & MutatingClientMessage)
  | ({ type: 'block:move'; blockId: string; targetId: string; position: 'above' | 'below' } & MutatingClientMessage)
  | ({ type: 'block:indent'; blockId: string } & MutatingClientMessage)
  | ({ type: 'block:outdent'; blockId: string } & MutatingClientMessage)
  | ({ type: 'block:merge'; targetId: string; sourceId: string } & MutatingClientMessage)
  | ({ type: 'page:title'; title: string } & MutatingClientMessage)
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
  | ({ type: 'block:insert'; afterId: string; block: Block } & MutatingServerMessage)
  | ({ type: 'block:update'; blockId: string; content: string } & MutatingServerMessage)
  | ({ type: 'block:delete'; blockId: string } & MutatingServerMessage)
  | ({ type: 'block:transform'; blockId: string; blockType: BlockType; properties: Record<string, unknown> } & MutatingServerMessage)
  | ({ type: 'block:move'; blockId: string; targetId: string; position: 'above' | 'below' } & MutatingServerMessage)
  | ({ type: 'block:indent'; blockId: string } & MutatingServerMessage)
  | ({ type: 'block:outdent'; blockId: string } & MutatingServerMessage)
  | ({ type: 'block:merge'; targetId: string; sourceId: string } & MutatingServerMessage)
  | ({ type: 'page:title'; title: string } & MutatingServerMessage)
  | { type: 'presence:cursor'; userId: string; blockId: string; offset: number }
  | { type: 'presence:selection'; userId: string; blockId: string; start: number; end: number }
  | { type: 'reject'; reason: 'stale_hlc'; page: Page }
  | { type: 'user:join'; user: RemoteUser }
  | { type: 'user:leave'; userId: string };
