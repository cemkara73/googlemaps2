import type { GoogleTaskItem, GoogleTaskList } from '../types';

export class WorkspaceAuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = 'WorkspaceAuthError';
    this.status = status;
  }
}

const TASKS_BASE = 'https://tasks.googleapis.com/tasks/v1';

async function tasksFetch<T>(
  path: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${TASKS_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });

  if (res.status === 401) {
    throw new WorkspaceAuthError('Google Tasks oturum süresi doldu. Lütfen yeniden bağlanın.', 401);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      (data as { error?: { message?: string } })?.error?.message ||
      `Google Tasks isteği başarısız oldu (${res.status}).`;
    throw new Error(msg);
  }
  return data as T;
}

export async function listTaskLists(accessToken: string): Promise<GoogleTaskList[]> {
  const data = await tasksFetch<{ items?: GoogleTaskList[] }>(
    '/users/@me/lists?maxResults=20',
    accessToken
  );
  return data.items ?? [];
}

export async function listTasks(
  accessToken: string,
  taskListId: string
): Promise<GoogleTaskItem[]> {
  const data = await tasksFetch<{ items?: GoogleTaskItem[] }>(
    `/lists/${encodeURIComponent(taskListId)}/tasks?showCompleted=true&showHidden=false&maxResults=50`,
    accessToken
  );
  return data.items ?? [];
}

export async function createGoogleTask(
  accessToken: string,
  taskListId: string,
  payload: { title: string; notes?: string; due?: string }
): Promise<GoogleTaskItem> {
  return tasksFetch<GoogleTaskItem>(
    `/lists/${encodeURIComponent(taskListId)}/tasks`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export async function updateGoogleTaskStatus(
  accessToken: string,
  taskListId: string,
  task: GoogleTaskItem,
  nextStatus: 'needsAction' | 'completed'
): Promise<GoogleTaskItem> {
  return tasksFetch<GoogleTaskItem>(
    `/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(task.id)}`,
    accessToken,
    {
      method: 'PATCH',
      body: JSON.stringify({
        status: nextStatus,
        completed: nextStatus === 'completed' ? new Date().toISOString() : null,
      }),
    }
  );
}

export async function deleteGoogleTask(
  accessToken: string,
  taskListId: string,
  taskId: string
): Promise<void> {
  await tasksFetch<void>(
    `/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    accessToken,
    {
      method: 'DELETE',
    }
  );
}
