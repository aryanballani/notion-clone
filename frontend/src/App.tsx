import { useState } from 'react';
import type { Page } from './types/block';
import { createMockPage } from './store/pageStore';
import PageEditor from './pages/PageEditor';
import './App.css';

function App() {
  const [pages, setPages] = useState<Page[]>(() => [createMockPage()]);
  const [activePageId, _setActivePageId] = useState<string>(() => pages[0].id);

  const activePage = pages.find((p) => p.id === activePageId) ?? pages[0];

  const handlePageChange = (updated: Page) => {
    setPages((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  return (
    <div className="app">
      <PageEditor
        page={activePage}
        onPageChange={handlePageChange}
      />
    </div>
  );
}

export default App;
