import { useEffect, useState, useCallback } from 'react';
import './FloatingToolbar.css';

interface ToolbarPosition {
  top: number;
  left: number;
}

const COMMANDS = [
  { label: 'B', command: 'bold', style: { fontWeight: 700 } },
  { label: 'I', command: 'italic', style: { fontStyle: 'italic' } as React.CSSProperties },
  { label: 'U', command: 'underline', style: { textDecoration: 'underline' } },
  { label: 'S', command: 'strikethrough', style: { textDecoration: 'line-through' } },
  { label: '</>', command: 'code', style: { fontFamily: 'var(--font-mono)', fontSize: '12px' } },
] as const;

export default function FloatingToolbar() {
  const [position, setPosition] = useState<ToolbarPosition | null>(null);
  const [activeCommands, setActiveCommands] = useState<Set<string>>(new Set());

  const updateToolbar = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) {
      setPosition(null);
      return;
    }
    const range = sel.getRangeAt(0);
    const container = range.commonAncestorContainer;
    const blockEl = (container.nodeType === Node.TEXT_NODE ? container.parentElement : container as HTMLElement)
      ?.closest('.block-content');
    if (!blockEl) {
      setPosition(null);
      return;
    }
    const rect = range.getBoundingClientRect();
    setPosition({ top: rect.top - 40, left: rect.left + rect.width / 2 });

    const active = new Set<string>();
    for (const cmd of COMMANDS) {
      if (cmd.command === 'code') continue;
      if (document.queryCommandState(cmd.command)) active.add(cmd.command);
    }
    setActiveCommands(active);
  }, []);

  useEffect(() => {
    document.addEventListener('selectionchange', updateToolbar);
    return () => document.removeEventListener('selectionchange', updateToolbar);
  }, [updateToolbar]);

  const handleCommand = (command: string) => {
    if (command === 'code') {
      document.execCommand('insertHTML', false, `<code>${window.getSelection()?.toString() ?? ''}</code>`);
    } else {
      document.execCommand(command);
    }
    updateToolbar();
  };

  if (!position) return null;

  return (
    <div
      className="floating-toolbar"
      style={{ top: position.top, left: position.left, transform: 'translateX(-50%)' }}
      onMouseDown={(e) => e.preventDefault()}
    >
      {COMMANDS.map((cmd, i) => (
        <span key={cmd.command} style={{ display: 'contents' }}>
          {i === COMMANDS.length - 1 && <div className="floating-toolbar-sep" />}
          <button
            className={`floating-toolbar-btn ${activeCommands.has(cmd.command) ? 'active' : ''}`}
            onClick={() => handleCommand(cmd.command)}
            style={cmd.style}
          >
            {cmd.label}
          </button>
        </span>
      ))}
    </div>
  );
}
