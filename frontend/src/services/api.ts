import type { Page } from '../types/block';

export interface PageSummary {
  id: string;
  title: string;
  updatedAt: string;
}

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8080';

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
