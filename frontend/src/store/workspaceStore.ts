import { v4 as uuidv4 } from 'uuid';
import type { Member, Workspace } from '../types/block';
import { createMockPage } from './pageStore';

const MEMBER_COLORS = ['#e53e3e', '#dd6b20', '#38a169', '#3182ce', '#805ad5', '#d53f8c'];

export function createMember(name: string): Member {
  const color = MEMBER_COLORS[Math.floor(Math.random() * MEMBER_COLORS.length)];
  return { id: uuidv4(), name, color, online: true };
}

function seedMembers(): Member[] {
  const you: Member = { id: uuidv4(), name: 'You', color: '#3182ce', online: true };
  const others = ['Alice', 'Bob', 'Carol'];
  const count = 1 + Math.floor(Math.random() * 2); // 1–2 others
  const picked = others.sort(() => Math.random() - 0.5).slice(0, count);
  return [you, ...picked.map((n) => createMember(n))];
}

export function createWorkspace(name: string): Workspace {
  return {
    id: uuidv4(),
    name,
    pages: [createMockPage()],
    members: seedMembers(),
  };
}

export function addMember(workspaces: Workspace[], wsId: string, name: string): Workspace[] {
  const member = createMember(name);
  return workspaces.map((ws) =>
    ws.id === wsId ? { ...ws, members: [...ws.members, member] } : ws,
  );
}

export function removeMember(workspaces: Workspace[], wsId: string, memberId: string): Workspace[] {
  return workspaces.map((ws) =>
    ws.id === wsId ? { ...ws, members: ws.members.filter((m) => m.id !== memberId) } : ws,
  );
}

export function toggleMemberOnline(workspaces: Workspace[], wsId: string, memberId: string): Workspace[] {
  return workspaces.map((ws) =>
    ws.id === wsId
      ? { ...ws, members: ws.members.map((m) => (m.id === memberId ? { ...m, online: !m.online } : m)) }
      : ws,
  );
}

export function renameWorkspace(
  workspaces: Workspace[],
  id: string,
  name: string,
): Workspace[] {
  return workspaces.map((ws) =>
    ws.id === id ? { ...ws, name } : ws,
  );
}

export function deleteWorkspace(
  workspaces: Workspace[],
  id: string,
): Workspace[] {
  return workspaces.filter((ws) => ws.id !== id);
}
