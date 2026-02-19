import { useState } from 'react';
import type { Page } from '../types/block';

interface Props {
  pages: Page[];
  activePageId: string;
  onSelectPage: (id: string) => void;
  onAddPage: () => void;
  onDeletePage: (id: string) => void;
}

export default function Sidebar({ pages, activePageId, onSelectPage, onAddPage, onDeletePage }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [menuPageId, setMenuPageId] = useState<string | null>(null);

  return (
    <nav className={`sidebar ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <div className="sidebar-top">
        <div className="sidebar-header">{collapsed ? 'N' : 'Nootion'}</div>
        <button
          className="sidebar-collapse-btn"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? '\u00BB' : '\u00AB'}
        </button>
      </div>

      {!collapsed && <div className="sidebar-section-label">PAGES</div>}

      <ul className="sidebar-page-list">
        {pages.map((page) => (
          <li
            key={page.id}
            className={'sidebar-page-item' + (page.id === activePageId ? ' active' : '')}
            onClick={() => onSelectPage(page.id)}
            title={collapsed ? (page.title || 'Untitled') : undefined}
          >
            <span className="sidebar-page-icon">{'\uD83D\uDCC4'}</span>
            {!collapsed && (
              <>
                <span className="sidebar-page-title">{page.title || 'Untitled'}</span>
                <button
                  className="sidebar-page-menu-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuPageId(menuPageId === page.id ? null : page.id);
                  }}
                >
                  {'\u22EF'}
                </button>
              </>
            )}
            {menuPageId === page.id && (
              <div className="sidebar-page-menu" onClick={(e) => e.stopPropagation()}>
                <button
                  className="sidebar-page-menu-item sidebar-page-menu-delete"
                  onClick={() => {
                    onDeletePage(page.id);
                    setMenuPageId(null);
                  }}
                >
                  Delete
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>

      <button className="sidebar-add-page" onClick={onAddPage}>
        {collapsed ? '+' : '+ Add page'}
      </button>
    </nav>
  );
}
