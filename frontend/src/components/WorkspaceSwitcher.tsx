import { useState, useRef, useEffect } from 'react';
import type { Workspace } from '../types/block';
import './WorkspaceSwitcher.css';

interface Props {
  workspaces: Workspace[];
  activeWorkspaceId: string;
  collapsed: boolean;
  onSwitch: (id: string) => void;
  onCreate: () => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
}

export default function WorkspaceSwitcher({
  workspaces,
  activeWorkspaceId,
  collapsed,
  onSwitch,
  onCreate,
  onRename,
  onDelete,
}: Props) {
  const [open, setOpen] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  const activeWorkspace = workspaces.find((ws) => ws.id === activeWorkspaceId);

  useEffect(() => {
    if (renamingId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingId]);

  useEffect(() => {
    if (!open) {
      setMenuId(null);
      setRenamingId(null);
    }
  }, [open]);

  const commitRename = () => {
    if (renamingId && renameValue.trim()) {
      onRename(renamingId, renameValue.trim());
    }
    setRenamingId(null);
  };

  const startRename = (ws: Workspace) => {
    setRenamingId(ws.id);
    setRenameValue(ws.name);
    setMenuId(null);
  };

  return (
    <div className="workspace-switcher" ref={dropdownRef}>
      <button
        className="workspace-switcher-trigger"
        onClick={() => setOpen(!open)}
      >
        {collapsed ? (activeWorkspace?.name[0] ?? 'W') : (activeWorkspace?.name ?? 'Workspace')}
        {!collapsed && <span className="workspace-switcher-chevron">{open ? '\u25B2' : '\u25BC'}</span>}
      </button>

      {open && (
        <>
          <div className="workspace-overlay" onClick={() => setOpen(false)} />
          <div className="workspace-dropdown">
            <div className="workspace-dropdown-label">Workspaces</div>
            <ul className="workspace-list">
              {workspaces.map((ws) => (
                <li
                  key={ws.id}
                  className={`workspace-item${ws.id === activeWorkspaceId ? ' active' : ''}`}
                >
                  {renamingId === ws.id ? (
                    <input
                      ref={renameInputRef}
                      className="workspace-rename-input"
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename();
                        if (e.key === 'Escape') setRenamingId(null);
                      }}
                      onBlur={commitRename}
                      onClick={(e) => e.stopPropagation()}
                    />
                  ) : (
                    <span
                      className="workspace-item-name"
                      onClick={() => { onSwitch(ws.id); setOpen(false); }}
                    >
                      {ws.name}
                    </span>
                  )}
                  <button
                    className="workspace-item-menu-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuId(menuId === ws.id ? null : ws.id);
                    }}
                  >
                    {'\u22EF'}
                  </button>
                  {menuId === ws.id && (
                    <div className="workspace-item-menu" onClick={(e) => e.stopPropagation()}>
                      <button onClick={() => startRename(ws)}>Rename</button>
                      <button
                        disabled={workspaces.length <= 1}
                        onClick={() => { onDelete(ws.id); setMenuId(null); }}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <button className="workspace-add-btn" onClick={() => { onCreate(); }}>
              + New workspace
            </button>
          </div>
        </>
      )}
    </div>
  );
}
