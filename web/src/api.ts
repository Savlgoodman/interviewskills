import type {
  DashboardStats,
  ItemType,
  Question,
  QuestionStatus,
  QuestionSummary,
  SourceItem,
  SourceSummary,
} from './types';

export class UnauthorizedError extends Error {
  constructor(message = '未登录或会话已过期，请输入访问密码') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

async function apiFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const res = await fetch(input, {
    ...init,
    credentials: 'include',
  });
  if (res.status === 401) {
    window.dispatchEvent(new CustomEvent('iskill:unauthorized'));
    const body = await res.json().catch(() => ({}));
    throw new UnauthorizedError(body?.detail || '未登录或会话已失效');
  }
  return res;
}

export async function checkAuthSession(): Promise<{
  authEnabled: boolean;
  authenticated: boolean;
}> {
  try {
    const res = await fetch('/api/auth/check', { credentials: 'include' });
    if (!res.ok) return { authEnabled: true, authenticated: false };
    const data = await res.json();
    const authEnabled = Boolean(data?.auth_enabled);
    return {
      authEnabled,
      authenticated: !authEnabled || Boolean(data?.authenticated),
    };
  } catch {
    return { authEnabled: false, authenticated: true };
  }
}

export async function loginWithPassword(password: string): Promise<void> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.detail || '访问密码错误，请重试');
  }
}

export async function logoutSession(): Promise<void> {
  await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
  }).catch(() => {});
}

export async function fetchStats(params?: {
  item_type?: string;
  company?: string;
  category?: string;
}): Promise<DashboardStats> {
  const qs = new URLSearchParams();
  if (params?.item_type) qs.set('item_type', params.item_type);
  if (params?.company) qs.set('company', params.company);
  if (params?.category) qs.set('category', params.category);
  const query = qs.toString();
  const res = await apiFetch(`/api/stats${query ? `?${query}` : ''}`);
  if (!res.ok) throw new Error('Failed to load stats');
  return res.json();
}

export async function fetchQuestionSummaries(params: {
  company?: string;
  category?: string;
  tag?: string;
  item_type?: string;
  status?: string;
  starred_only?: boolean;
  search?: string;
  source_aweme_id?: string;
  sort_by?: string;
}): Promise<QuestionSummary[]> {
  const qs = new URLSearchParams();
  qs.set('summary', 'true');
  if (params.company) qs.set('company', params.company);
  if (params.category) qs.set('category', params.category);
  if (params.tag) qs.set('tag', params.tag);
  if (params.item_type) qs.set('item_type', params.item_type);
  if (params.status) qs.set('status', params.status);
  if (params.starred_only) qs.set('starred_only', 'true');
  if (params.search) qs.set('search', params.search);
  if (params.source_aweme_id) qs.set('source_aweme_id', params.source_aweme_id);
  if (params.sort_by) qs.set('sort_by', params.sort_by);
  qs.set('limit', '1000');

  const res = await apiFetch(`/api/questions?${qs.toString()}`);
  if (!res.ok) throw new Error('Failed to load question summaries');
  return res.json();
}

export async function fetchQuestionDetail(
  id: number,
  signal?: AbortSignal
): Promise<Question> {
  const res = await apiFetch(`/api/questions/${id}`, { signal });
  if (!res.ok) throw new Error(`Failed to load question #${id}`);
  return res.json();
}

export async function fetchSourceSummaries(status?: string): Promise<SourceSummary[]> {
  const qs = new URLSearchParams({ summary: 'true', limit: '500' });
  if (status) qs.set('status', status);
  const res = await apiFetch(`/api/sources?${qs.toString()}`);
  if (!res.ok) throw new Error('Failed to load source summaries');
  return res.json();
}

export async function fetchSourceDetail(awemeId: string): Promise<SourceItem> {
  const res = await apiFetch(`/api/sources/${awemeId}`);
  if (!res.ok) throw new Error(`Failed to load source ${awemeId}`);
  return res.json();
}

export async function purgeSourceQuestions(
  awemeId: string,
  options?: { reset_pending?: boolean; force?: boolean }
): Promise<{
  ok: boolean;
  deleted_count: number;
  protected_ids: number[];
  source_reset_to_pending: boolean;
}> {
  const qs = new URLSearchParams();
  qs.set('reset_pending', String(options?.reset_pending ?? true));
  qs.set('force', String(options?.force ?? false));
  const res = await apiFetch(`/api/sources/${awemeId}/questions?${qs.toString()}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('清空该源作品题目失败');
  return res.json();
}

export async function patchQuestion(
  id: number,
  patch: Partial<{
    question_text: string;
    item_type: ItemType;
    status: QuestionStatus;
    is_starred: boolean;
    company: string;
    category: string;
    clear_answer: boolean;
    demote_answer_to_reference: boolean;
  }>
): Promise<Question> {
  const res = await apiFetch(`/api/questions/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error('Failed to update question');
  return res.json();
}

export async function deleteQuestionById(id: number): Promise<void> {
  const res = await apiFetch(`/api/questions/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('删除题目失败');
}

export async function putAnswer(
  id: number,
  payload: { my_answer: string; discussion_notes?: string | null; status: QuestionStatus }
): Promise<Question> {
  const res = await apiFetch(`/api/questions/${id}/answer`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to save answer');
  return res.json();
}

export async function addSourceByUrl(
  url: string
): Promise<{ ok: boolean; source: SourceItem }> {
  const res = await apiFetch('/api/sources/add', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, download_video: true }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: '添加来源失败' }));
    throw new Error(err.detail || '添加来源失败');
  }
  return res.json();
}
