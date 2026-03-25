import { useState, useEffect, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type { Page, Workspace, Member, PageChange } from './types/block';
import type { ServerMessage } from './types/messages';
import { createPage } from './store/pageStore';
import { createWorkspace, renameWorkspace, deleteWorkspace, addMember, removeMember } from './store/workspaceStore';
import { ws } from './services/websocket';
import Sidebar from './components/Sidebar';
import PageEditor from './pages/PageEditor';
import './App.css';

function App() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>(() => [createWorkspace('My Workspace')]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(() => workspaces[0].id);
  const [activePageId, setActivePageId] = useState<string>(() => workspaces[0].pages[0].id);
  const [userId] = useState(() => uuidv4());

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const pages = activeWorkspace.pages;
  const activePage = pages.find((p) => p.id === activePageId) ?? pages[0];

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
    const targetPageId = typeof change === 'function' ? activePageId : change.id;
    updateActiveWorkspacePages((pages) =>
      pages.map((page) => {
        if (page.id !== targetPageId) return page;
        return typeof change === 'function' ? change(page) : change;
      }),
    );
  };

  const handleAddPage = () => {
    const newPage = createPage();
    updateActiveWorkspacePages((p) => [...p, newPage]);
    setActivePageId(newPage.id);
  };

  const handleDeletePage = (id: string) => {
    const remaining = pages.filter((p) => p.id !== id);
    if (remaining.length === 0) {
      const newPage = createPage();
      updateActiveWorkspacePages(() => [newPage]);
      setActivePageId(newPage.id);
    } else {
      updateActiveWorkspacePages((p) => p.filter((pg) => pg.id !== id));
      if (id === activePageId) {
        setActivePageId(remaining[0].id);
      }
    }
  };

  const handleCreateWorkspace = () => {
    const ws = createWorkspace(`Workspace ${workspaces.length + 1}`);
    setWorkspaces((prev) => [...prev, ws]);
    setActiveWorkspaceId(ws.id);
    setActivePageId(ws.pages[0].id);
  };

  const handleSwitchWorkspace = (id: string) => {
    const ws = workspaces.find((w) => w.id === id);
    if (!ws) return;
    setActiveWorkspaceId(id);
    setActivePageId(ws.pages[0].id);
  };

  const handleRenameWorkspace = (id: string, name: string) => {
    setWorkspaces((prev) => renameWorkspace(prev, id, name));
  };

  const handleDeleteWorkspace = (id: string) => {
    if (workspaces.length <= 1) return;
    const remaining = deleteWorkspace(workspaces, id);
    setWorkspaces(remaining);
    if (id === activeWorkspaceId) {
      setActiveWorkspaceId(remaining[0].id);
      setActivePageId(remaining[0].pages[0].id);
    }
  };

  const handleAddMember = (name: string) => {
    setWorkspaces((prev) => addMember(prev, activeWorkspaceId, name));
  };

  const handleRemoveMember = (memberId: string) => {
    setWorkspaces((prev) => removeMember(prev, activeWorkspaceId, memberId));
  };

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
        prev.map((w) =>
          w.id === activeWorkspaceId
            ? {
                ...w,
                pages: w.pages.map((p) => (p.id === activePageId ? initPage : p)),
                members,
              }
            : w,
        ),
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
    ws.connect(activeWorkspaceId, activePageId, userId);
    const unsub = ws.onMessage(handleServerMessage);
    return () => {
      unsub();
      ws.disconnect();
    };
  }, [activeWorkspaceId, activePageId, handleServerMessage, userId]);

  return (
    <div className="app">
      <Sidebar
        pages={pages}
        activePageId={activePage.id}
        onSelectPage={setActivePageId}
        onAddPage={handleAddPage}
        onDeletePage={handleDeletePage}
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspaceId}
        onSwitchWorkspace={handleSwitchWorkspace}
        onCreateWorkspace={handleCreateWorkspace}
        onRenameWorkspace={handleRenameWorkspace}
        onDeleteWorkspace={handleDeleteWorkspace}
        members={activeWorkspace.members}
        onAddMember={handleAddMember}
        onRemoveMember={handleRemoveMember}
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
