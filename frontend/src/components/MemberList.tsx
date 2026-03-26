import { useState } from 'react';
import type { Member } from '../types/block';
import './MemberList.css';

interface Props {
  members: Member[];
  collapsed: boolean;
  readOnly?: boolean;
  onAdd: (name: string) => void;
  onRemove: (id: string) => void;
}

export default function MemberList({ members, collapsed, readOnly = false, onAdd, onRemove }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [newName, setNewName] = useState('');

  const onlineMembers = members.filter((m) => m.online);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onAdd(trimmed);
    setNewName('');
  };

  if (collapsed) {
    return (
      <div className="member-dots-collapsed">
        {onlineMembers.slice(0, 4).map((m) => (
          <div
            key={m.id}
            className="member-dot-small"
            style={{ backgroundColor: m.color }}
            title={m.name}
          />
        ))}
        {onlineMembers.length > 4 && (
          <div className="member-dot-overflow">+{onlineMembers.length - 4}</div>
        )}
      </div>
    );
  }

  return (
    <div className="member-list">
      <div className="member-avatars" onClick={() => setExpanded(!expanded)}>
        {onlineMembers.slice(0, 5).map((m) => (
          <div key={m.id} className="member-avatar" style={{ backgroundColor: m.color }} title={m.name}>
            {m.name[0].toUpperCase()}
          </div>
        ))}
        {onlineMembers.length > 5 && <div className="member-avatar member-avatar-overflow">+{onlineMembers.length - 5}</div>}
        <span className="member-count">{onlineMembers.length} online</span>
      </div>

      {expanded && (
        <div className="member-panel">
          <div className="member-panel-title">Members</div>
          <ul className="member-panel-list">
            {members.map((m) => (
              <li key={m.id} className="member-panel-item">
                <div className="member-avatar-sm" style={{ backgroundColor: m.color }}>
                  {m.name[0].toUpperCase()}
                  {m.online && <span className="member-online-dot" />}
                </div>
                <span className="member-panel-name">{m.name}</span>
                <span className={`member-panel-status ${m.online ? 'online' : ''}`}>
                  {m.online ? 'online' : 'offline'}
                </span>
                {!readOnly && m.name !== 'You' && (
                  <button className="member-remove-btn" onClick={() => onRemove(m.id)} title="Remove">
                    &times;
                  </button>
                )}
              </li>
            ))}
          </ul>
          {!readOnly && (
            <form className="member-add-form" onSubmit={handleSubmit}>
              <input
                className="member-add-input"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Add member..."
              />
            </form>
          )}
        </div>
      )}
    </div>
  );
}
