import { useCallback, useEffect, useRef, useState } from 'react';
import type { BlockType } from '../types/block';
import './SlashMenu.css';

interface MenuOption {
  icon: string;
  label: string;
  type: BlockType;
  description: string;
  shortcut?: string;
  category: 'Basic blocks' | 'Lists' | 'Advanced';
  properties?: Record<string, unknown>;
}

const MENU_OPTIONS: MenuOption[] = [
  { icon: 'Aa', label: 'Text', type: 'text', description: 'Plain text block', category: 'Basic blocks' },
  { icon: 'H₁', label: 'Heading 1', type: 'heading', description: 'Large heading', shortcut: '# + space', category: 'Basic blocks', properties: { level: 1 } },
  { icon: 'H₂', label: 'Heading 2', type: 'heading', description: 'Medium heading', shortcut: '## + space', category: 'Basic blocks', properties: { level: 2 } },
  { icon: 'H₃', label: 'Heading 3', type: 'heading', description: 'Small heading', shortcut: '### + space', category: 'Basic blocks', properties: { level: 3 } },
  { icon: '•', label: 'Bullet List', type: 'bullet', description: 'Simple bullet list', shortcut: '- + space', category: 'Lists' },
  { icon: '1.', label: 'Numbered List', type: 'numbered', description: 'Numbered list', shortcut: '1. + space', category: 'Lists' },
  { icon: '☐', label: 'To-do', type: 'todo', description: 'Checkbox item', shortcut: '[] + space', category: 'Lists', properties: { checked: false } },
  { icon: '▶', label: 'Toggle', type: 'toggle', description: 'Collapsible block', category: 'Lists', properties: { open: false } },
  { icon: '⟨/⟩', label: 'Code', type: 'code', description: 'Code block', shortcut: '``` + enter', category: 'Advanced' },
  { icon: '❝', label: 'Quote', type: 'quote', description: 'Quote block', shortcut: '> + space', category: 'Advanced' },
  { icon: '―', label: 'Divider', type: 'divider', description: 'Horizontal divider', shortcut: '--- + space', category: 'Advanced' },
];

const CATEGORY_ORDER = ['Basic blocks', 'Lists', 'Advanced'] as const;

interface Props {
  position: { top: number; left: number };
  onSelect: (type: BlockType, properties?: Record<string, unknown>) => void;
  onClose: () => void;
}

export default function SlashMenu({ position, onSelect, onClose }: Props) {
  const [filter, setFilter] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);

  const filtered = MENU_OPTIONS.filter((opt) => {
    const q = filter.toLowerCase();
    return opt.label.toLowerCase().includes(q) || opt.description.toLowerCase().includes(q);
  });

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

  const categories = CATEGORY_ORDER.filter(
    (cat) => filtered.some((opt) => opt.category === cat),
  );

  return (
    <div
      ref={menuRef}
      className="slash-menu"
      style={{ top: position.top, left: position.left }}
      onClick={(e) => e.stopPropagation()}
    >
      {categories.map((cat) => (
        <div key={cat}>
          <div className="slash-menu-header">{cat}</div>
          {filtered
            .filter((opt) => opt.category === cat)
            .map((option) => {
              const flatIdx = filtered.indexOf(option);
              return (
                <div
                  key={option.label}
                  className={`slash-menu-item ${flatIdx === activeIdx ? 'active' : ''}`}
                  onMouseEnter={() => setActiveIdx(flatIdx)}
                  onClick={() => onSelect(option.type, option.properties)}
                >
                  <span className="slash-menu-item-icon">{option.icon}</span>
                  <span className="slash-menu-item-label">{option.label}</span>
                  <span className="slash-menu-item-desc">{option.description}</span>
                  {option.shortcut && (
                    <span className="slash-menu-item-shortcut">{option.shortcut}</span>
                  )}
                </div>
              );
            })}
        </div>
      ))}
    </div>
  );
}
