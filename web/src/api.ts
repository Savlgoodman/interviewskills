import type {
  DashboardStats,
  Question,
  QuestionStatus,
  QuestionSummary,
  SourceItem,
  SourceSummary,
} from './types';

export async function fetchStats(): Promise<DashboardStats> {
  const res = await fetch('/api/stats');
  if (!res.ok) throw new Error('Failed to load stats');
  return res.json();
}

export async function fetchQuestionSummaries(params: {
  company?: string;
  category?: string;
  item_type?: string;
  status?: string;
  starred_only?: boolean;
  search?: string;
  sort_by?: string;
}): Promise<QuestionSummary[]> {
  const qs = new URLSearchParams();
  qs.set('summary', 'true');
  if (params.company) qs.set('company', params.company);
  if (params.category) qs.set('category', params.category);
  if (params.item_type) qs.set('item_type', params.item_type);
  if (params.status) qs.set('status', params.status);
  if (params.starred_only) qs.set('starred_only', 'true');
  if (params.search) qs.set('search', params.search);
  if (params.sort_by) qs.set('sort_by', params.sort_by);
  qs.set('limit', '1000');

  const res = await fetch(`/api/questions?${qs.toString()}`);
  if (!res.ok) throw new Error('Failed to load question summaries');
  return res.json();
}

export async function fetchQuestionDetail(
  id: number,
  signal?: AbortSignal
): Promise<Question> {
  const res = await fetch(`/api/questions/${id}`, { signal });
  if (!res.ok) throw new Error(`Failed to load question #${id}`);
  return res.json();
}

export async function fetchSourceSummaries(status?: string): Promise<SourceSummary[]> {
  const qs = new URLSearchParams({ summary: 'true', limit: '500' });
  if (status) qs.set('status', status);
  const res = await fetch(`/api/sources?${qs.toString()}`);
  if (!res.ok) throw new Error('Failed to load source summaries');
  return res.json();
}

export async function fetchSourceDetail(awemeId: string): Promise<SourceItem> {
  const res = await fetch(`/api/sources/${awemeId}`);
  if (!res.ok) throw new Error(`Failed to load source ${awemeId}`);
  return res.json();
}

export async function patchQuestion(
  id: number,
  patch: Partial<{
    status: QuestionStatus;
    is_starred: boolean;
    company: string;
    category: string;
  }>
): Promise<Question> {
  const res = await fetch(`/api/questions/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error('Failed to update question');
  return res.json();
}

export async function putAnswer(
  id: number,
  payload: { my_answer: string; discussion_notes?: string | null; status: QuestionStatus }
): Promise<Question> {
  const res = await fetch(`/api/questions/${id}/answer`, {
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
  const res = await fetch('/api/sources/add', {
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
