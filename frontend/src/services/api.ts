import type { Page } from '../types/block';

export interface PageSummary {
  id: string;
  title: string;
  updatedAt: string;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  shardIndex?: number;
}

function getApiBase(): string {
  const configured = import.meta.env.VITE_API_URL;
  if (configured) {
    return configured;
  }

  if (typeof window !== 'undefined') {
    return window.location.origin;
  }

  return 'http://localhost:8080';
}

const API_BASE = getApiBase();

export async function fetchWorkspaces(): Promise<WorkspaceSummary[]> {
  const response = await fetch(`${API_BASE}/v1/workspaces`);
  if (!response.ok) {
    throw new Error(`failed to fetch workspaces: ${response.status}`);
  }

  const payload = await response.json() as { workspaces: WorkspaceSummary[] };
  return payload.workspaces;
}

export async function fetchPages(workspaceId: string): Promise<PageSummary[]> {
  const response = await fetch(`${API_BASE}/v1/workspaces/${workspaceId}/pages`);
  if (!response.ok) {
    throw new Error(`failed to fetch pages: ${response.status}`);
  }

  const payload = await response.json() as { pages: PageSummary[] };
  return payload.pages;
}

export async function fetchPage(workspaceId: string, pageId: string): Promise<Page> {
  const response = await fetch(`${API_BASE}/v1/workspaces/${workspaceId}/pages/${pageId}`);
  if (!response.ok) {
    throw new Error(`failed to fetch page: ${response.status}`);
  }

  const payload = await response.json() as { page: Page };
  return payload.page;
}

export async function createPage(workspaceId: string, title = 'Untitled'): Promise<Page> {
  const response = await fetch(`${API_BASE}/v1/workspaces/${workspaceId}/pages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title }),
  });
  if (!response.ok) {
    throw new Error(`failed to create page: ${response.status}`);
  }

  const payload = await response.json() as { page: Page };
  return payload.page;
}

export async function deletePage(workspaceId: string, pageId: string): Promise<void> {
  const response = await fetch(`${API_BASE}/v1/workspaces/${workspaceId}/pages/${pageId}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new Error(`failed to delete page: ${response.status}`);
  }
}

export async function createWorkspace(name = 'Untitled Workspace'): Promise<{ workspace: WorkspaceSummary; page: Page }> {
  const response = await fetch(`${API_BASE}/v1/workspaces`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name }),
  });
  if (!response.ok) {
    throw new Error(`failed to create workspace: ${response.status}`);
  }

  return await response.json() as { workspace: WorkspaceSummary; page: Page };
}

export async function renameWorkspace(workspaceId: string, name: string): Promise<WorkspaceSummary> {
  const response = await fetch(`${API_BASE}/v1/workspaces/${workspaceId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name }),
  });
  if (!response.ok) {
    throw new Error(`failed to rename workspace: ${response.status}`);
  }

  const payload = await response.json() as { workspace: WorkspaceSummary };
  return payload.workspace;
}

export async function deleteWorkspace(workspaceId: string): Promise<void> {
  const response = await fetch(`${API_BASE}/v1/workspaces/${workspaceId}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new Error(`failed to delete workspace: ${response.status}`);
  }
}
