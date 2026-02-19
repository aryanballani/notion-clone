import { useCallback, useEffect, useRef, useState } from 'react';
import type { BlockType } from '../types/block';
import './SlashMenu.css';

interface MenuOption {
  label: string;
  type: BlockType;
  description: string;
  properties?: Record<string, unknown>;
}

const MENU_OPTIONS: MenuOption[] = [
  { label: 'Text', type: 'text', description: 'Plain text block' },
  { label: 'Heading 1', type: 'heading', description: 'Large heading', properties: { level: 1 } },
  { label: 'Heading 2', type: 'heading', description: 'Medium heading', properties: { level: 2 } },
  { label: 'Heading 3', type: 'heading', description: 'Small heading', properties: { level: 3 } },
  { label: 'Bullet List', type: 'bullet', description: 'Simple bullet list' },
  { label: 'Numbered List', type: 'numbered', description: 'Numbered list' },
  { label: 'To-do', type: 'todo', description: 'Checkbox item', properties: { checked: false } },
  { label: 'Toggle', type: 'toggle', description: 'Collapsible block', properties: { open: false } },
  { label: 'Code', type: 'code', description: 'Code block' },
  { label: 'Quote', type: 'quote', description: 'Quote block' },
  { label: 'Divider', type: 'divider', description: 'Horizontal divider' },
];

interface Props {
  position: { top: number; left: number };
  onSelect: (type: BlockType, properties?: Record<string, unknown>) => void;
  onClose: () => void;
}

export default function SlashMenu({ position, onSelect, onClose }: Props) {
  const [filter, setFilter] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);

  const filtered = MENU_OPTIONS.filter(
    (opt) => opt.label.toLowerCase().includes(filter.toLowerCase()),
  );

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((prev) => Math.min(prev + 1, filtered.length - 1));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((prev) => Math.max(prev - 1, 0));
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      if (filtered[activeIdx]) {
        onSelect(filtered[activeIdx].type, filtered[activeIdx].properties);
      }
      return;
    }
    // Build filter from printable chars
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      setFilter((prev) => prev + e.key);
      setActiveIdx(0);
    }
    if (e.key === 'Backspace') {
      setFilter((prev) => {
        if (prev.length === 0) {
          onClose();
          return prev;
        }
        return prev.slice(0, -1);
      });
      setActiveIdx(0);
    }
  }, [filtered, activeIdx, onSelect, onClose]);

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [handleKeyDown]);

  useEffect(() => {
    setActiveIdx(0);
  }, [filter]);

  if (filtered.length === 0) {
    return null;
  }

  return (
    <div
      ref={menuRef}
      className="slash-menu"
      style={{ top: position.top, left: position.left }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="slash-menu-header">Turn into</div>
      {filtered.map((option, idx) => (
        <div
          key={option.label}
          className={`slash-menu-item ${idx === activeIdx ? 'active' : ''}`}
          onMouseEnter={() => setActiveIdx(idx)}
          onClick={() => onSelect(option.type, option.properties)}
        >
          <span className="slash-menu-item-label">{option.label}</span>
          <span className="slash-menu-item-desc">{option.description}</span>
        </div>
      ))}
    </div>
  );
}
