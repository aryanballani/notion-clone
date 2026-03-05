import { useState } from 'react';
import type { Page, Workspace } from './types/block';
import { createPage } from './store/pageStore';
import { createWorkspace, renameWorkspace, deleteWorkspace } from './store/workspaceStore';
import Sidebar from './components/Sidebar';
import PageEditor from './pages/PageEditor';
import './App.css';

function App() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>(() => [createWorkspace('My Workspace')]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(() => workspaces[0].id);
  const [activePageId, setActivePageId] = useState<string>(() => workspaces[0].pages[0].id);

  const activeWorkspace = workspaces.find((ws) => ws.id === activeWorkspaceId) ?? workspaces[0];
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

  const handlePageChange = (updated: Page) => {
    updateActiveWorkspacePages((p) => p.map((pg) => (pg.id === updated.id ? updated : pg)));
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
      />
      <PageEditor
        page={activePage}
        onPageChange={handlePageChange}
      />
    </div>
  );
}

export default App;
