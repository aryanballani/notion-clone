import { v4 as uuidv4 } from 'uuid';
import type { Workspace } from '../types/block';
import { createMockPage } from './pageStore';

export function createWorkspace(name: string): Workspace {
  return {
    id: uuidv4(),
    name,
    pages: [createMockPage()],
  };
}

export function renameWorkspace(
  workspaces: Workspace[],
  id: string,
  name: string,
): Workspace[] {
  return workspaces.map((ws) =>
    ws.id === id ? { ...ws, name } : ws,
  );
}

export function deleteWorkspace(
  workspaces: Workspace[],
  id: string,
): Workspace[] {
  return workspaces.filter((ws) => ws.id !== id);
}
