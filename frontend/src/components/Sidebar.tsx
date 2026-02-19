import type { Page } from '../types/block';

interface Props {
  pages: Page[];
  activePageId: string;
  onSelectPage: (id: string) => void;
  onAddPage: () => void;
}

export default function Sidebar({ pages, activePageId, onSelectPage, onAddPage }: Props) {
  return (
    <nav className="sidebar">
      <div className="sidebar-header">Raven</div>

      <ul className="sidebar-page-list">
        {pages.map((page) => (
          <li
            key={page.id}
            className={
              'sidebar-page-item' + (page.id === activePageId ? ' active' : '')
            }
            onClick={() => onSelectPage(page.id)}
          >
            {page.title || 'Untitled'}
          </li>
        ))}
      </ul>

      <button className="sidebar-add-page" onClick={onAddPage}>
        + Add page
      </button>
    </nav>
  );
}
