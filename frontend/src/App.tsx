import { useState, useEffect, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type { Page, Workspace, Member, PageChange } from './types/block';
import type { ServerMessage } from './types/messages';
import { ws } from './services/websocket';
import { fetchPage, fetchPages } from './services/api';
import Sidebar from './components/Sidebar';
import PageEditor from './pages/PageEditor';
import './App.css';

const DEFAULT_WORKSPACE_ID = import.meta.env.VITE_WORKSPACE_ID ?? '11111111-1111-1111-1111-111111111111';
const DEFAULT_WORKSPACE_NAME = 'My Workspace';

function App() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId] = useState<string>(DEFAULT_WORKSPACE_ID);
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
  }, [activeWorkspaceId, activePageId, userId]);

  useEffect(() => {
    let cancelled = false;

    async function loadWorkspace() {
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

        setWorkspaces([{
          id: activeWorkspaceId,
          name: DEFAULT_WORKSPACE_NAME,
          pages: loadedPages,
          members: [],
        }]);
        setActivePageId(loadedPages[0].id);
      } catch (error) {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : 'Failed to load workspace';
        setLoadError(message);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadWorkspace();

    return () => {
      cancelled = true;
    };
  }, [activeWorkspaceId]);

  useEffect(() => {
    if (!activePageId) return;
    ws.connect(activeWorkspaceId, activePageId, userId);
    const unsub = ws.onMessage(handleServerMessage);
    return () => {
      unsub();
      ws.disconnect();
    };
  }, [activeWorkspaceId, activePageId, handleServerMessage, userId]);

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
        readOnly
        onSelectPage={setActivePageId}
        onAddPage={noop}
        onDeletePage={noop}
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspaceId}
        onSwitchWorkspace={noop}
        onCreateWorkspace={noop}
        onRenameWorkspace={noop}
        onDeleteWorkspace={noop}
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
