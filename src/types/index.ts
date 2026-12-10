export interface Task {
  id: string;
  /** De quem é: user1, user2 ou familia (da casa, sem responsável). */
  workspaceId: string;
  title: string;
  description?: string;
  status: 'pending' | 'in_progress' | 'done';
  priority: 'high' | 'medium' | 'low';
  dueDate?: string; // AAAA-MM-DD
  dueTime?: string; // HH:mm
  createdAt: string;
}

export type DocCategory = 'identidade' | 'comprovantes' | 'contratos' | 'saude' | 'educacao' | 'outros';
