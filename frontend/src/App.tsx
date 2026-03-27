import { useState, useEffect, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type { Page, Workspace, Member, PageChange } from './types/block';
import type { ServerMessage } from './types/messages';
import { ws } from './services/websocket';
import {
  createPage,
  createWorkspace,
  deletePage,
  deleteWorkspace,
  fetchPage,
  fetchPages,
  fetchWorkspaces,
  renameWorkspace,
} from './services/api';
import Sidebar from './components/Sidebar';
import PageEditor from './pages/PageEditor';
import './App.css';

const DEFAULT_WORKSPACE_ID = import.meta.env.VITE_WORKSPACE_ID ?? '11111111-1111-1111-1111-111111111111';

function App() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(DEFAULT_WORKSPACE_ID);
  const [activePageId, setActivePageId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [userId] = useState(() => uuidv4());

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? null;
  const pages = activeWorkspace?.pages ?? [];
  const activePage = pages.find((p) => p.id === activePageId) ?? pages[0] ?? null;

  const updateActiveWorkspacePages = (updater: (pages: Page[]) => Page[]) => {
    setWorkspaces((prev) =>
      prev.map((ws) =>
        ws.id === activeWorkspaceId
          ? { ...ws, pages: updater(ws.pages) }
          : ws,
      ),
    );
  };

  const handlePageChange = (change: PageChange) => {
    if (!activePageId) return;
    const targetPageId = typeof change === 'function' ? activePageId : change.id;
    updateActiveWorkspacePages((pages) =>
      pages.map((page) => {
        if (page.id !== targetPageId) return page;
        return typeof change === 'function' ? change(page) : change;
      }),
    );
  };

  const noop = () => {};

  const mergeWorkspacePages = useCallback((workspaceId: string, pagesForWorkspace: Page[]) => {
    setWorkspaces((prev) =>
      prev.map((ws) =>
        ws.id === workspaceId
          ? { ...ws, pages: pagesForWorkspace }
          : ws,
      ),
    );
  }, []);

  const handleAddPage = useCallback(async () => {
    try {
      const newPage = await createPage(activeWorkspaceId);
      setWorkspaces((prev) =>
        prev.map((ws) =>
          ws.id === activeWorkspaceId
            ? { ...ws, pages: [newPage, ...ws.pages] }
            : ws,
        ),
      );
      setActivePageId(newPage.id);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create page';
      setLoadError(message);
    }
  }, [activeWorkspaceId]);

  const handleDeletePage = useCallback(async (pageId: string) => {
    try {
      await deletePage(activeWorkspaceId, pageId);
      setWorkspaces((prev) =>
        prev.map((ws) => {
          if (ws.id !== activeWorkspaceId) {
            return ws;
          }

          const nextPages = ws.pages.filter((page) => page.id !== pageId);
          if (activePageId === pageId) {
            setActivePageId(nextPages[0]?.id ?? '');
          }

          return { ...ws, pages: nextPages };
        }),
      );
      setLoadError(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete page';
      setLoadError(message);
    }
  }, [activePageId, activeWorkspaceId]);

  const handleCreateWorkspace = useCallback(async () => {
    try {
      const created = await createWorkspace();
      setWorkspaces((prev) => [
        ...prev,
        {
          id: created.workspace.id,
          name: created.workspace.name,
          shardIndex: created.workspace.shardIndex,
          pages: [created.page],
          members: [],
        },
      ]);
      setActiveWorkspaceId(created.workspace.id);
      setActivePageId(created.page.id);
      setLoadError(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create workspace';
      setLoadError(message);
    }
  }, []);

  const handleRenameWorkspace = useCallback(async (workspaceId: string, name: string) => {
    try {
      const renamed = await renameWorkspace(workspaceId, name);
      setWorkspaces((prev) =>
        prev.map((ws) =>
          ws.id === workspaceId ? { ...ws, name: renamed.name, shardIndex: renamed.shardIndex ?? ws.shardIndex } : ws,
        ),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to rename workspace';
      setLoadError(message);
    }
  }, []);

  const handleDeleteWorkspace = useCallback(async (workspaceId: string) => {
    try {
      await deleteWorkspace(workspaceId);
      setWorkspaces((prev) => {
        const remaining = prev.filter((ws) => ws.id !== workspaceId);
        const nextActive = remaining.find((ws) => ws.id === activeWorkspaceId) ?? remaining[0] ?? null;
        setActiveWorkspaceId(nextActive?.id ?? '');
        setActivePageId(nextActive?.pages[0]?.id ?? '');
        return remaining;
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete workspace';
      setLoadError(message);
    }
  }, [activeWorkspaceId]);

  // --- WebSocket lifecycle ---

  const handleServerMessage = useCallback((msg: ServerMessage) => {
    if (msg.type === 'init') {
      // Replace page state with server's authoritative state
      const initPage = msg.page;
      const members: Member[] = msg.users.map((u) => ({
        id: u.id,
        name: u.id === userId ? 'You' : u.name,
        color: u.color,
        online: true,
      }));
      setWorkspaces((prev) =>
        prev.map((w) => {
          if (w.id !== activeWorkspaceId) return w;
          const existing = w.pages.some((p) => p.id === initPage.id);
          return {
            ...w,
            pages: existing ? w.pages.map((p) => (p.id === initPage.id ? initPage : p)) : [initPage, ...w.pages],
            members,
          };
        }),
      );
      setActivePageId(initPage.id);
      return;
    }

    if (msg.type === 'user:join') {
      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === activeWorkspaceId
            ? {
                ...w,
                members: w.members.some((m) => m.id === msg.user.id)
                  ? w.members.map((m) => (m.id === msg.user.id ? { ...m, online: true } : m))
                  : [...w.members, { ...msg.user, online: true }],
              }
            : w,
        ),
      );
      return;
    }

    if (msg.type === 'user:leave') {
      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === activeWorkspaceId
            ? { ...w, members: w.members.map((m) => (m.id === msg.userId ? { ...m, online: false } : m)) }
            : w,
        ),
      );
      return;
    }

    // block:* and page:title messages are handled by PageEditor
  }, [activeWorkspaceId, userId]);

  useEffect(() => {
    let cancelled = false;

    async function loadWorkspaces() {
      try {
        setIsLoading(true);
        setLoadError(null);
        const workspaceSummaries = await fetchWorkspaces();
        if (workspaceSummaries.length === 0) {
          throw new Error('no workspaces available');
        }
        if (cancelled) return;

        setWorkspaces((prev) =>
          workspaceSummaries.map((workspace) => {
            const existing = prev.find((ws) => ws.id === workspace.id);
            return {
              id: workspace.id,
              name: workspace.name,
              shardIndex: workspace.shardIndex ?? existing?.shardIndex,
              pages: existing?.pages ?? [],
              members: existing?.members ?? [],
            };
          }),
        );
        setActiveWorkspaceId((current) => {
          if (workspaceSummaries.some((workspace) => workspace.id === current)) return current;
          const seeded = workspaceSummaries.find((workspace) => workspace.id === DEFAULT_WORKSPACE_ID);
          return seeded?.id ?? workspaceSummaries[0].id;
        });
      } catch (error) {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : 'Failed to load workspaces';
        setLoadError(message);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadWorkspaces();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!activeWorkspaceId) return;

    let cancelled = false;

    async function loadPagesForWorkspace() {
      try {
        setIsLoading(true);
        setLoadError(null);
        const pageSummaries = await fetchPages(activeWorkspaceId);
        if (pageSummaries.length === 0) {
          throw new Error('workspace has no pages');
        }

        const loadedPages = await Promise.all(
          pageSummaries.map((page) => fetchPage(activeWorkspaceId, page.id)),
        );
        if (cancelled) return;

        mergeWorkspacePages(activeWorkspaceId, loadedPages);
        setActivePageId((current) =>
          loadedPages.some((page) => page.id === current) ? current : loadedPages[0].id,
        );
      } catch (error) {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : 'Failed to load workspace';
        setLoadError(message);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadPagesForWorkspace();

    return () => {
      cancelled = true;
    };
  }, [activeWorkspaceId, mergeWorkspacePages]);

  useEffect(() => {
    if (!activePageId) return;
    ws.connect(activeWorkspaceId, activePageId, userId);
    const unsub = ws.onMessage(handleServerMessage);
    return () => {
      unsub();
      ws.disconnect();
    };
  }, [activeWorkspaceId, activePageId, handleServerMessage, userId]);

  useEffect(() => {
    const reconnectIfVisible = () => {
      if (document.visibilityState === 'visible') {
        ws.ensureConnected();
      }
    };

    const reconnectOnFocus = () => {
      ws.ensureConnected();
    };

    document.addEventListener('visibilitychange', reconnectIfVisible);
    window.addEventListener('focus', reconnectOnFocus);
    return () => {
      document.removeEventListener('visibilitychange', reconnectIfVisible);
      window.removeEventListener('focus', reconnectOnFocus);
    };
  }, []);

  if (isLoading) {
    return <div className="app-status">Loading workspace...</div>;
  }

  if (loadError) {
    return <div className="app-status app-status-error">Failed to load workspace: {loadError}</div>;
  }

  if (!activeWorkspace || !activePage) {
    return <div className="app-status app-status-error">Workspace data is unavailable.</div>;
  }

  return (
    <div className="app">
      <Sidebar
        pages={pages}
        activePageId={activePage.id}
        readOnly={false}
        workspacesReadOnly={false}
        membersReadOnly
        canAddPages
        canDeletePages={pages.length > 1}
        onSelectPage={setActivePageId}
        onAddPage={() => { void handleAddPage(); }}
        onDeletePage={(id) => { void handleDeletePage(id); }}
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspaceId}
        onSwitchWorkspace={(id) => {
          setActivePageId('');
          setActiveWorkspaceId(id);
        }}
        onCreateWorkspace={() => { void handleCreateWorkspace(); }}
        onRenameWorkspace={(id, name) => { void handleRenameWorkspace(id, name); }}
        onDeleteWorkspace={(id) => { void handleDeleteWorkspace(id); }}
        members={activeWorkspace.members}
        onAddMember={noop}
        onRemoveMember={noop}
      />
      <PageEditor
        page={activePage}
        onPageChange={handlePageChange}
        userId={userId}
      />
    </div>
  );
}

export default App;
