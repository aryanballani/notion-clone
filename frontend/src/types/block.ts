export type BlockType =
  | 'text'
  | 'heading'
  | 'code'
  | 'todo'
  | 'toggle'
  | 'image'
  | 'page'
  | 'bullet'
  | 'numbered'
  | 'quote'
  | 'divider';

export interface Block {
  id: string;
  type: BlockType;
  content: string;
  children: Block[];
  properties: Record<string, unknown>;
}

export interface Page {
  id: string;
  title: string;
  blocks: Block[];
}

export interface Workspace {
  id: string;
  name: string;
  pages: Page[];
}
