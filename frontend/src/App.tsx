import { useState } from 'react';
import type { Page } from './types/block';
import { createMockPage, createPage } from './store/pageStore';
import Sidebar from './components/Sidebar';
import PageEditor from './pages/PageEditor';
import './App.css';

function App() {
  const [pages, setPages] = useState<Page[]>(() => [createMockPage()]);
  const [activePageId, setActivePageId] = useState<string>(() => pages[0].id);

  const activePage = pages.find((p) => p.id === activePageId) ?? pages[0];

  const handlePageChange = (updated: Page) => {
    setPages((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleAddPage = () => {
    const newPage = createPage();
    setPages((prev) => [...prev, newPage]);
    setActivePageId(newPage.id);
  };

  const handleDeletePage = (id: string) => {
    const remaining = pages.filter((p) => p.id !== id);
    if (remaining.length === 0) {
      const newPage = createPage();
      setPages([newPage]);
      setActivePageId(newPage.id);
    } else {
      setPages(remaining);
      if (id === activePageId) {
        setActivePageId(remaining[0].id);
      }
    }
  };

  return (
    <div className="app">
      <Sidebar
        pages={pages}
        activePageId={activePageId}
        onSelectPage={setActivePageId}
        onAddPage={handleAddPage}
        onDeletePage={handleDeletePage}
      />
      <PageEditor
        page={activePage}
        onPageChange={handlePageChange}
      />
    </div>
  );
}

export default App;
