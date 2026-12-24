import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowUpDown,
  BarChart3,
  BookMarked,
  BookOpen,
  Bookmark,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  FileText,
  Film,
  Filter,
  FolderSync,
  GripVertical,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Link2,
  Loader2,
  Maximize2,
  MessageSquare,
  MessageSquarePlus,
  Moon,
  PanelTopClose,
  PanelTopOpen,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Search,
  Sparkles,
  Star,
  Sun,
  Tag,
  Target,
  X,
} from 'lucide-react';
import {
  addSourceByUrl,
  fetchQuestionDetail,
  fetchQuestionSummaries,
  fetchSourceDetail,
  fetchSourceSummaries,
  fetchStats,
  patchQuestion,
  putAnswer,
} from './api';
import type {
  DashboardStats,
  Question,
  QuestionStatus,
  QuestionSummary,
  SourceItem,
  SourceSummary,
} from './types';

/**
 * Viewport-aware Lazy Image:
 * Only assigns `src` and begins network fetch + async decode when entering within
 * `rootMargin` of the visible viewport, preventing main-thread decode jank.
 */
function ViewportLazyImage({
  src,
  alt,
  className = '',
  onClick,
}: {
  src: string;
  alt: string;
  className?: string;
  onClick?: () => void;
}) {
  const holderRef = useRef<HTMLDivElement | null>(null);
  const [shouldLoad, setShouldLoad] = useState<boolean>(false);
  const [loaded, setLoaded] = useState<boolean>(false);

  useEffect(() => {
    setLoaded(false);
  }, [src]);

  useEffect(() => {
    const el = holderRef.current;
    if (!el || shouldLoad) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShouldLoad(true);
          obs.disconnect();
        }
      },
      { rootMargin: '140px', threshold: 0.01 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [shouldLoad, src]);

  return (
    <div
      ref={holderRef}
      onClick={onClick}
      className="w-full h-full relative flex items-center justify-center overflow-hidden"
    >
      {!loaded && (
        <div className="absolute inset-0 bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
      )}
      {shouldLoad && (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          className={`${className} transition-opacity duration-300 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
}

function getCompanyBadgeClass(company: string): string {
  const c = company || '未注明';
  if (c.includes('字节'))
    return 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-500/30';
  if (c.includes('腾讯'))
    return 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30';
  if (c.includes('美团'))
    return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30';
  if (c.includes('阿里') || c.includes('淘天'))
    return 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30';
  if (c.includes('百度'))
    return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30';
  if (c.includes('拼多多'))
    return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30';
  if (c.includes('阶跃') || c.toLowerCase().includes('stepfun'))
    return 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30';
  if (c.includes('大疆') || c.includes('米哈游') || c.includes('得物'))
    return 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200 dark:bg-fuchsia-500/15 dark:text-fuchsia-300 dark:border-fuchsia-500/30';
  if (c.includes('网易') || c.includes('携程') || c.includes('理想') || c.includes('长鑫'))
    return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30';
  if (c === '未注明' || c === '通用' || c === '通用高频')
    return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  return 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30';
}

const STATUS_META: Record<
  QuestionStatus,
  { label: string; badge: string; dot: string }
> = {
  todo: {
    label: '待共创讨论',
    badge:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
    dot: 'bg-amber-500 dark:bg-amber-400',
  },
  discussing: {
    label: '讨论进行中',
    badge:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
    dot: 'bg-sky-500 dark:bg-sky-400',
  },
  done: {
    label: '已共创攻克',
    badge:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
    dot: 'bg-emerald-500 dark:bg-emerald-400',
  },
  review: {
    label: '重点待二刷',
    badge:
      'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30',
    dot: 'bg-purple-500 dark:bg-purple-400',
  },
};

const DEFAULT_WIDTHS: [number, number, number] = [27, 43, 30];
const QUESTION_PAGE_CHUNK = 40;
const SOURCE_PAGE_CHUNK = 15;

export default function App() {
  // Theme (Light / Dark)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('iskill_theme');
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('iskill_theme', theme);
  }, [theme]);

  // Collapsible Top 3 Cards
  const [collapseStats, setCollapseStats] = useState<boolean>(
    () => localStorage.getItem('iskill_col_stats') === '1'
  );
  const [collapseCapsules, setCollapseCapsules] = useState<boolean>(
    () => localStorage.getItem('iskill_col_capsules') === '1'
  );
  const [collapseToolbar, setCollapseToolbar] = useState<boolean>(
    () => localStorage.getItem('iskill_col_toolbar') === '1'
  );

  useEffect(() => {
    localStorage.setItem('iskill_col_stats', collapseStats ? '1' : '0');
  }, [collapseStats]);
  useEffect(() => {
    localStorage.setItem('iskill_col_capsules', collapseCapsules ? '1' : '0');
  }, [collapseCapsules]);
  useEffect(() => {
    localStorage.setItem('iskill_col_toolbar', collapseToolbar ? '1' : '0');
  }, [collapseToolbar]);

  const allTopCollapsed = collapseStats && collapseCapsules && collapseToolbar;
  const toggleAllTopCards = () => {
    const next = !allTopCollapsed;
    setCollapseStats(next);
    setCollapseCapsules(next);
    setCollapseToolbar(next);
  };

  // Resizable 3-Pane Widths [left%, center%, right%]
  const [paneWidths, setPaneWidths] = useState<[number, number, number]>(() => {
    try {
      const raw = localStorage.getItem('iskill_pane_widths');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          Array.isArray(parsed) &&
          parsed.length === 3 &&
          Math.abs(parsed[0] + parsed[1] + parsed[2] - 100) < 1
        ) {
          return [parsed[0], parsed[1], parsed[2]];
        }
      }
    } catch {}
    return DEFAULT_WIDTHS;
  });

  const workbenchRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    which: 'left' | 'right' | null;
    startX: number;
    startWidths: [number, number, number];
  }>({ which: null, startX: 0, startWidths: DEFAULT_WIDTHS });
  const [activeSplitter, setActiveSplitter] = useState<'left' | 'right' | null>(null);

  const startResize = useCallback(
    (which: 'left' | 'right', e: React.MouseEvent) => {
      e.preventDefault();
      dragStateRef.current = {
        which,
        startX: e.clientX,
        startWidths: [...paneWidths] as [number, number, number],
      };
      setActiveSplitter(which);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    },
    [paneWidths]
  );

  useEffect(() => {
    if (!activeSplitter) return;
    const onMouseMove = (e: MouseEvent) => {
      const container = workbenchRef.current;
      const st = dragStateRef.current;
      if (!container || !st.which) return;
      const rect = container.getBoundingClientRect();
      const usableWidth = rect.width - 24;
      if (usableWidth <= 0) return;
      const deltaPct = ((e.clientX - st.startX) / usableWidth) * 100;
      const [l0, _c0, r0] = st.startWidths;

      if (st.which === 'left') {
        const maxLeft = 100 - r0 - 24;
        const nextLeft = Math.min(Math.max(l0 + deltaPct, 17), Math.min(48, maxLeft));
        const nextCenter = 100 - r0 - nextLeft;
        setPaneWidths([nextLeft, nextCenter, r0]);
      } else {
        const maxRight = 100 - l0 - 24;
        const nextRight = Math.min(Math.max(r0 - deltaPct, 18), Math.min(50, maxRight));
        const nextCenter = 100 - l0 - nextRight;
        setPaneWidths([l0, nextCenter, nextRight]);
      }
    };

    const onMouseUp = () => {
      dragStateRef.current.which = null;
      setActiveSplitter(null);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [activeSplitter]);

  useEffect(() => {
    localStorage.setItem('iskill_pane_widths', JSON.stringify(paneWidths));
  }, [paneWidths]);

  const resetPaneWidths = () => setPaneWidths(DEFAULT_WIDTHS);

  // Core Data State: Lightweight Directory Summaries + Single On-Demand Detail!
  const [activeTab, setActiveTab] = useState<'all' | 'question' | 'knowledge' | 'sources'>(
    'question'
  );
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [questionSummaries, setQuestionSummaries] = useState<QuestionSummary[]>([]);
  const [visibleQuestionsCount, setVisibleQuestionsCount] = useState<number>(
    QUESTION_PAGE_CHUNK
  );

  // Single selected item detail (loaded on demand when clicked!)
  const [selectedQuestionId, setSelectedQuestionId] = useState<number | null>(null);
  const [selectedQuestion, setSelectedQuestion] = useState<Question | null>(null);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const detailCacheRef = useRef<Map<number, Question>>(new Map());

  // Lightweight source summaries + progressive render count
  const [sourceSummaries, setSourceSummaries] = useState<SourceSummary[]>([]);
  const [visibleSourcesCount, setVisibleSourcesCount] = useState<number>(
    SOURCE_PAGE_CHUNK
  );
  const [loading, setLoading] = useState<boolean>(true);

  // Filters
  const [selectedCompany, setSelectedCompany] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [starredOnly, setStarredOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('newest');
  const [sourceStatusFilter, setSourceStatusFilter] = useState<string>('');

  // Media & Section UI state
  const [activeMediaIdx, setActiveMediaIdx] = useState<number>(0);
  const [showAuthorRef, setShowAuthorRef] = useState<boolean>(false);
  const [showSourceDesc, setShowSourceDesc] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Inline Editor
  const [editingAnswer, setEditingAnswer] = useState<boolean>(false);
  const [draftAnswer, setDraftAnswer] = useState<string>('');
  const [draftNotes, setDraftNotes] = useState<string>('');
  const [savingAnswer, setSavingAnswer] = useState<boolean>(false);

  // Add Source by Douyin URL Modal
  const [showAddUrlModal, setShowAddUrlModal] = useState<boolean>(false);
  const [newSourceUrl, setNewSourceUrl] = useState<string>('');
  const [addingSource, setAddingSource] = useState<boolean>(false);
  const [addSourceFeedback, setAddSourceFeedback] = useState<{
    ok: boolean;
    msg: string;
    awemeId?: string;
  } | null>(null);

  // Source modal preview (fetched on demand)
  const [previewSource, setPreviewSource] = useState<SourceItem | null>(null);
  const [previewSourceLoading, setPreviewSourceLoading] = useState<boolean>(false);
  const [previewSourceImgIdx, setPreviewSourceImgIdx] = useState<number>(0);

  // Load ONLY lightweight directory index + dashboard stats
  const loadDirectorySummaries = async () => {
    setLoading(true);
    try {
      const itemTypeFilter =
        activeTab === 'question' || activeTab === 'knowledge' ? activeTab : undefined;
      const effectiveStatus =
        activeTab === 'knowledge' ? undefined : selectedStatus || undefined;

      const [st, summaries] = await Promise.all([
        fetchStats(),
        fetchQuestionSummaries({
          company: selectedCompany || undefined,
          category: selectedCategory || undefined,
          item_type: itemTypeFilter,
          status: effectiveStatus,
          starred_only: starredOnly,
          search: searchQuery || undefined,
          sort_by: sortBy,
        }),
      ]);
      setStats(st);
      setQuestionSummaries(summaries);
      setVisibleQuestionsCount(QUESTION_PAGE_CHUNK);

      if (summaries.length > 0) {
        setSelectedQuestionId((prev) =>
          prev && summaries.some((q) => q.id === prev) ? prev : summaries[0].id
        );
      } else {
        setSelectedQuestionId(null);
        setSelectedQuestion(null);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Load ONLY lightweight source cards
  const loadSourcesList = async () => {
    setLoading(true);
    try {
      const [st, list] = await Promise.all([
        fetchStats(),
        fetchSourceSummaries(sourceStatusFilter || undefined),
      ]);
      setStats(st);
      setSourceSummaries(list);
      setVisibleSourcesCount(SOURCE_PAGE_CHUNK);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'sources') {
      loadSourcesList();
      return;
    }
    const timer = setTimeout(() => {
      loadDirectorySummaries();
    }, 80);
    return () => clearTimeout(timer);
  }, [
    activeTab,
    selectedCompany,
    selectedCategory,
    selectedStatus,
    starredOnly,
    searchQuery,
    sortBy,
  ]);

  useEffect(() => {
    if (activeTab === 'sources') {
      loadSourcesList();
    }
  }, [sourceStatusFilter]);

  // On-Demand Single-Item Detail Loader: runs ONLY for the one selected item!
  useEffect(() => {
    if (!selectedQuestionId) {
      setSelectedQuestion(null);
      return;
    }

    setEditingAnswer(false);
    setShowAuthorRef(false);
    setShowSourceDesc(false);

    const cached = detailCacheRef.current.get(selectedQuestionId);
    if (cached) {
      setSelectedQuestion(cached);
    }

    const controller = new AbortController();
    setDetailLoading(!cached);

    fetchQuestionDetail(selectedQuestionId, controller.signal)
      .then((detail) => {
        detailCacheRef.current.set(detail.id, detail);
        setSelectedQuestion(detail);
        setDetailLoading(false);
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          console.error(err);
          setDetailLoading(false);
        }
      });

    return () => controller.abort();
  }, [selectedQuestionId]);

  // Auto-position media viewer when single question detail arrives
  useEffect(() => {
    if (!selectedQuestion) return;
    const files = selectedQuestion.source_media_files || [];
    const mp4Index = files.findIndex((f) => f.toLowerCase().endsWith('.mp4'));
    if (mp4Index >= 0) {
      setActiveMediaIdx(mp4Index);
      return;
    }
    const targetOneBased = selectedQuestion.source_image_indices?.[0];
    if (targetOneBased && targetOneBased >= 1 && targetOneBased <= files.length) {
      setActiveMediaIdx(targetOneBased - 1);
    } else {
      setActiveMediaIdx(0);
    }
  }, [selectedQuestion?.id, selectedQuestion?.source_media_files?.length]);

  // Progressive scroll handler for Left Question List
  const handleQuestionListScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (
      visibleQuestionsCount < questionSummaries.length &&
      el.scrollTop + el.clientHeight >= el.scrollHeight - 240
    ) {
      setVisibleQuestionsCount((prev) =>
        Math.min(prev + QUESTION_PAGE_CHUNK, questionSummaries.length)
      );
    }
  };

  // Progressive scroll handler + sentinel observer for Sources Grid
  const sourcesScrollRef = useRef<HTMLDivElement | null>(null);
  const sourcesSentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (activeTab !== 'sources') return;
    const sentinel = sourcesSentinelRef.current;
    const root = sourcesScrollRef.current;
    if (!sentinel || !root) return;
    if (visibleSourcesCount >= sourceSummaries.length) return;

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleSourcesCount((prev) =>
            Math.min(prev + SOURCE_PAGE_CHUNK, sourceSummaries.length)
          );
        }
      },
      { root, rootMargin: '220px', threshold: 0.01 }
    );
    obs.observe(sentinel);
    return () => obs.disconnect();
  }, [activeTab, visibleSourcesCount, sourceSummaries.length]);

  const visibleQuestions = useMemo(
    () => questionSummaries.slice(0, visibleQuestionsCount),
    [questionSummaries, visibleQuestionsCount]
  );

  const visibleSources = useMemo(
    () => sourceSummaries.slice(0, visibleSourcesCount),
    [sourceSummaries, visibleSourcesCount]
  );

  const handleOpenSourcePreview = async (awemeId: string) => {
    setPreviewSourceLoading(true);
    setPreviewSourceImgIdx(0);
    try {
      const full = await fetchSourceDetail(awemeId);
      const mp4Idx = full.media_files.findIndex((f) => f.toLowerCase().endsWith('.mp4'));
      setPreviewSourceImgIdx(mp4Idx >= 0 ? mp4Idx : 0);
      setPreviewSource(full);
    } catch (err) {
      console.error(err);
    } finally {
      setPreviewSourceLoading(false);
    }
  };

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const buildAgentDiscussPrompt = (q: Question) => {
    const meta = [q.company, q.department_or_role, q.interview_round]
      .filter(Boolean)
      .join(' · ');
    return `我们来一起分析讨论题库里的 #${q.id} 题（${meta}：「${q.question_text}」）。请先读取题目与原帖图集/参考上下文，帮我拆解面试官的核心考察点与原帖参考的优缺点，带我一起探讨思路，等我们讨论定稿后再存入数据库！`;
  };

  const syncUpdatedQuestionState = (updated: Question) => {
    detailCacheRef.current.set(updated.id, updated);
    if (selectedQuestionId === updated.id) {
      setSelectedQuestion(updated);
    }
    setQuestionSummaries((prev) =>
      prev.map((item) =>
        item.id === updated.id
          ? {
              ...item,
              status: updated.status,
              is_starred: updated.is_starred,
              has_my_answer: Boolean(updated.my_answer),
              has_author_reference: Boolean(updated.author_reference),
              updated_at: updated.updated_at,
            }
          : item
      )
    );
    fetchStats().then(setStats).catch(() => {});
  };

  const handleToggleStarSummary = async (
    id: number,
    currentStarred: boolean,
    e?: React.MouseEvent
  ) => {
    if (e) e.stopPropagation();
    const updated = await patchQuestion(id, { is_starred: !currentStarred });
    syncUpdatedQuestionState(updated);
  };

  const handleStatusChange = async (q: Question, status: QuestionStatus) => {
    const updated = await patchQuestion(q.id, { status });
    syncUpdatedQuestionState(updated);
  };

  const handleStartEditAnswer = (q: Question) => {
    const existingBody =
      q.item_type === 'knowledge'
        ? q.my_answer || q.author_reference || ''
        : q.my_answer || '';
    setDraftAnswer(existingBody);
    setDraftNotes(q.discussion_notes || '');
    setEditingAnswer(true);
  };

  const handleSaveAnswer = async () => {
    if (!selectedQuestion) return;
    setSavingAnswer(true);
    try {
      const nextStatus: QuestionStatus =
        selectedQuestion.item_type === 'knowledge'
          ? 'done'
          : draftAnswer.trim()
          ? 'done'
          : 'todo';
      const updated = await putAnswer(selectedQuestion.id, {
        my_answer: draftAnswer,
        discussion_notes: draftNotes || null,
        status: nextStatus,
      });
      syncUpdatedQuestionState(updated);
      setEditingAnswer(false);
    } finally {
      setSavingAnswer(false);
    }
  };

  const handleAddSourceUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSourceUrl.trim()) return;
    setAddingSource(true);
    setAddSourceFeedback(null);
    try {
      const res = await addSourceByUrl(newSourceUrl.trim());
      setAddSourceFeedback({
        ok: true,
        msg: `已归档作品 ${res.source.aweme_id}（@${res.source.author_name}，${
          res.source.media_type === 'note' ? '图文/长文' : '视频'
        }），状态为待提取`,
        awemeId: res.source.aweme_id,
      });
      setNewSourceUrl('');
      fetchStats().then(setStats).catch(() => {});
      if (activeTab === 'sources') loadSourcesList();
    } catch (err: any) {
      setAddSourceFeedback({
        ok: false,
        msg: err?.message || '添加失败，请检查链接或登录态',
      });
    } finally {
      setAddingSource(false);
    }
  };

  const mediaFiles = selectedQuestion?.source_media_files || [];
  const currentMediaRel = mediaFiles[activeMediaIdx] || null;
  const currentMediaUrl = currentMediaRel ? `/media/${currentMediaRel}` : null;
  const isCurrentVideo = currentMediaRel?.toLowerCase().endsWith('.mp4');
  const posterRel = mediaFiles.find((f) => !f.toLowerCase().endsWith('.mp4'));
  const posterUrl = posterRel ? `/media/${posterRel}` : undefined;

  const examTotal = stats?.questions.question_type_count ?? 0;
  const knowledgeTotal = stats?.questions.knowledge_type_count ?? 0;
  const doneExam = stats?.questions.done ?? 0;
  const todoExam = stats?.questions.todo ?? 0;
  const masteryPct = examTotal > 0 ? Math.round((doneExam / examTotal) * 100) : 0;

  const isKnowledgeCard = selectedQuestion?.item_type === 'knowledge';
  const knowledgeBody =
    selectedQuestion?.my_answer || selectedQuestion?.author_reference || '';

  const hasActiveFilter = Boolean(
    selectedCompany || selectedCategory || selectedStatus || starredOnly || searchQuery
  );

  return (
    <div className="h-screen overflow-hidden flex flex-col bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors">
      {/* Subtle Top Ambient Gradient (Dark Mode) */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-48 hidden dark:block bg-gradient-to-b from-indigo-950/30 via-slate-950/10 to-transparent" />

      {/* Top Navigation Header */}
      <header className="shrink-0 z-30 border-b border-slate-200/90 dark:border-white/10 bg-white/90 dark:bg-slate-950/85 backdrop-blur-xl">
        <div className="max-w-[1920px] mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-cyan-500 flex items-center justify-center shadow-sm shadow-indigo-500/20">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                  InterviewSkills
                </h1>
                <span className="hidden sm:inline-block text-[11px] font-medium px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30">
                  Diamondore76 · 面试收藏库
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden md:block">
                面试真题人机共创 · 面试知识点多模态结构化直读
              </p>
            </div>
          </div>

          {/* Center Navigation Tabs */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900/90 p-1 rounded-xl border border-slate-200/80 dark:border-white/10">
            <button
              onClick={() => setActiveTab('question')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                activeTab === 'question'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Target className="w-3.5 h-3.5" />
              <span>面试真题</span>
              <span
                className={`px-1.5 py-0.2 rounded-md text-[11px] ${
                  activeTab === 'question'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200/80 text-slate-700 dark:bg-black/30 dark:text-slate-300'
                }`}
              >
                {examTotal}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('knowledge')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                activeTab === 'knowledge'
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <BookMarked className="w-3.5 h-3.5" />
              <span>面试知识点</span>
              <span
                className={`px-1.5 py-0.2 rounded-md text-[11px] ${
                  activeTab === 'knowledge'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200/80 text-slate-700 dark:bg-black/30 dark:text-slate-300'
                }`}
              >
                {knowledgeTotal}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('all')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                activeTab === 'all'
                  ? 'bg-slate-800 text-white dark:bg-slate-700'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>全部合并</span>
              <span
                className={`px-1.5 py-0.2 rounded-md text-[11px] ${
                  activeTab === 'all'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200/80 text-slate-700 dark:bg-black/30 dark:text-slate-300'
                }`}
              >
                {stats?.questions.total ?? 0}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('sources')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                activeTab === 'sources'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>收藏源归档</span>
              <span
                className={`px-1.5 py-0.2 rounded-md text-[11px] ${
                  activeTab === 'sources'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200/80 text-slate-700 dark:bg-black/30 dark:text-slate-300'
                }`}
              >
                {stats?.sources.total ?? 0}
              </span>
            </button>
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setAddSourceFeedback(null);
                setShowAddUrlModal(true);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition cursor-pointer"
              title="通过抖音链接或分享口令主动添加新信息源"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">添加抖音链接</span>
            </button>

            <button
              onClick={() =>
                copyText(
                  'sync-cmd',
                  '请帮我增量同步抖音「面试」收藏夹的最新作品（只增不删）：面试真题客观提取留白待我们讨论，面试知识点请直接用多模态把里面的核心知识结构化整理好！'
                )
              }
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-slate-200 dark:border-white/10 transition cursor-pointer"
              title="复制给 Agent 的增量同步指令"
            >
              {copiedId === 'sync-cmd' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-300 hidden xl:inline">
                    已复制同步指令
                  </span>
                </>
              ) : (
                <>
                  <FolderSync className="w-3.5 h-3.5 text-indigo-500 dark:text-cyan-400" />
                  <span className="hidden xl:inline">复制同步指令</span>
                </>
              )}
            </button>

            {activeTab !== 'sources' && (
              <button
                onClick={toggleAllTopCards}
                className="p-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-slate-300 dark:border-white/10 transition cursor-pointer"
                title={
                  allTopCollapsed ? '展开全部顶栏卡片' : '折叠全部顶栏卡片以最大化阅读空间'
                }
              >
                {allTopCollapsed ? (
                  <PanelTopOpen className="w-4 h-4" />
                ) : (
                  <PanelTopClose className="w-4 h-4" />
                )}
              </button>
            )}

            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="p-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-amber-300 dark:border-white/10 transition cursor-pointer"
              title={theme === 'dark' ? '切换为浅色模式' : '切换为深色模式'}
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4 text-slate-700" />
              )}
            </button>

            <button
              onClick={() => {
                detailCacheRef.current.clear();
                if (activeTab === 'sources') {
                  loadSourcesList();
                } else {
                  loadDirectorySummaries();
                }
              }}
              className="p-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-slate-300 dark:border-white/10 transition cursor-pointer"
              title="刷新数据"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? 'animate-spin text-indigo-500' : ''}`}
              />
            </button>
          </div>
        </div>
      </header>

      {activeTab !== 'sources' ? (
        <main className="flex-1 min-h-0 max-w-[1920px] w-full mx-auto px-4 pt-2.5 pb-3 flex flex-col gap-2.5">
          {/* ====== TOP COLLAPSIBLE CARDS ====== */}
          <div className="shrink-0 flex flex-col gap-2">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
              {/* Collapsible Card 1: KPI Stats */}
              <div className="lg:col-span-4 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 shadow-xs overflow-hidden">
                <div
                  onClick={() => setCollapseStats(!collapseStats)}
                  className="px-3.5 py-2 flex items-center justify-between cursor-pointer hover:bg-slate-50 dark:hover:bg-white/[0.02] select-none"
                >
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                    <BarChart3 className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" />
                    <span>题库与知识点概览</span>
                    {collapseStats && (
                      <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                        真题 {examTotal} · 待讨论 {todoExam} · 知识点 {knowledgeTotal}
                      </span>
                    )}
                  </div>
                  <button className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
                    {collapseStats ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronUp className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {!collapseStats && (
                  <div className="px-3.5 pb-3 pt-1 border-t border-slate-100 dark:border-white/5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            面试真题
                          </div>
                          <div className="text-xl font-bold text-slate-900 dark:text-white">
                            {examTotal}
                          </div>
                        </div>
                        <div className="h-7 w-px bg-slate-200 dark:bg-white/10" />
                        <div>
                          <div className="text-[11px] text-amber-600 dark:text-amber-300/90">
                            待讨论
                          </div>
                          <div className="text-lg font-semibold text-amber-600 dark:text-amber-300">
                            {todoExam}
                          </div>
                        </div>
                        <div className="h-7 w-px bg-slate-200 dark:bg-white/10" />
                        <div>
                          <div className="text-[11px] text-emerald-600 dark:text-emerald-300/90">
                            已攻克
                          </div>
                          <div className="text-lg font-semibold text-emerald-600 dark:text-emerald-300">
                            {doneExam}
                          </div>
                        </div>
                        <div className="h-7 w-px bg-slate-200 dark:bg-white/10" />
                        <div>
                          <div className="text-[11px] text-violet-600 dark:text-violet-300/90">
                            知识点精粹
                          </div>
                          <div className="text-lg font-semibold text-violet-600 dark:text-violet-300">
                            {knowledgeTotal}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          攻克率
                        </span>
                        <div className="text-base font-bold text-indigo-600 dark:text-indigo-300">
                          {masteryPct}%
                        </div>
                      </div>
                    </div>
                    <div className="mt-2">
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-500"
                          style={{ width: `${masteryPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        <span>
                          已解析收藏源 {stats?.sources.extracted ?? 0} /{' '}
                          {stats?.sources.total ?? 0}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                          重点星标 {stats?.questions.starred ?? 0}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Collapsible Card 2: Capsule Filter Wall */}
              <div className="lg:col-span-8 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 shadow-xs overflow-hidden">
                <div
                  onClick={() => setCollapseCapsules(!collapseCapsules)}
                  className="px-3.5 py-2 flex items-center justify-between cursor-pointer hover:bg-slate-50 dark:hover:bg-white/[0.02] select-none"
                >
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                    <Building2 className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                    <span>
                      {activeTab === 'knowledge'
                        ? '按技术领域胶囊快速筛选'
                        : '按面试公司胶囊快速筛选'}
                    </span>
                    {(selectedCompany || selectedCategory) && (
                      <span className="px-2 py-0.2 rounded-md text-[11px] bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                        已选: {[selectedCompany, selectedCategory].filter(Boolean).join(' / ')}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {hasActiveFilter && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedCompany('');
                          setSelectedCategory('');
                          setSelectedStatus('');
                          setStarredOnly(false);
                          setSearchQuery('');
                        }}
                        className="flex items-center gap-1 text-[11px] text-indigo-600 dark:text-indigo-300 hover:underline cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        重置筛选
                      </button>
                    )}
                    <span className="text-slate-400">
                      {collapseCapsules ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronUp className="w-3.5 h-3.5" />
                      )}
                    </span>
                  </div>
                </div>

                {!collapseCapsules && (
                  <div className="px-3.5 pb-3 pt-1.5 border-t border-slate-100 dark:border-white/5">
                    {activeTab === 'knowledge' ? (
                      <div className="flex flex-wrap gap-1.5 max-h-16 overflow-y-auto pr-1">
                        <button
                          onClick={() => setSelectedCategory('')}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                            selectedCategory === ''
                              ? 'bg-violet-600 text-white border-violet-600 shadow-xs'
                              : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200/70 dark:bg-slate-800/70 dark:text-slate-300 dark:border-white/10 dark:hover:bg-slate-800'
                          }`}
                        >
                          全部领域 ({knowledgeTotal})
                        </button>
                        {(stats?.categories || []).map((cat) => {
                          const active = selectedCategory === cat.name;
                          return (
                            <button
                              key={cat.name}
                              onClick={() => setSelectedCategory(active ? '' : cat.name)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                                active
                                  ? 'ring-2 ring-violet-500 bg-violet-50 text-violet-800 border-violet-400 dark:bg-violet-500/30 dark:text-white dark:border-violet-400'
                                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 dark:bg-slate-800/75 dark:text-slate-200 dark:border-white/10 dark:hover:bg-slate-800'
                              }`}
                            >
                              {cat.name}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5 max-h-16 overflow-y-auto pr-1">
                        <button
                          onClick={() => setSelectedCompany('')}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                            selectedCompany === ''
                              ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                              : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200/70 dark:bg-slate-800/70 dark:text-slate-300 dark:border-white/10 dark:hover:bg-slate-800'
                          }`}
                        >
                          全部公司 ({stats?.questions.total ?? 0})
                        </button>
                        {(stats?.companies || []).map((c) => {
                          const active = selectedCompany === c.name;
                          return (
                            <button
                              key={c.name}
                              onClick={() => setSelectedCompany(active ? '' : c.name)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                                active
                                  ? 'ring-2 ring-indigo-500 bg-indigo-50 text-indigo-900 border-indigo-400 dark:bg-indigo-500/30 dark:text-white dark:border-indigo-400'
                                  : `${getCompanyBadgeClass(c.name)} hover:brightness-95 dark:hover:brightness-110`
                              }`}
                            >
                              {c.name}{' '}
                              <span className="opacity-75 font-normal">({c.count})</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Collapsible Card 3: Search & Toolbar */}
            <div className="rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 shadow-xs overflow-hidden">
              {collapseToolbar ? (
                <div
                  onClick={() => setCollapseToolbar(false)}
                  className="px-3.5 py-1.5 flex items-center justify-between cursor-pointer hover:bg-slate-50 dark:hover:bg-white/[0.02] select-none"
                >
                  <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <Search className="w-3.5 h-3.5 text-slate-400" />
                    <span>搜索与排序工具栏（已折叠）</span>
                    {searchQuery && (
                      <span className="px-2 py-0.2 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                        关键词: {searchQuery}
                      </span>
                    )}
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </div>
              ) : (
                <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
                    <div className="relative flex-1 max-w-md min-w-[200px]">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={
                          activeTab === 'knowledge'
                            ? '搜索知识点标题、概念或正文关键词...'
                            : '搜索面试题干、考点标签（如 MCP / Agent Loop / Redis / MVCC）...'
                        }
                        className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950/90 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                      />
                      {searchQuery && (
                        <button
                          onClick={() => setSearchQuery('')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Filter className="w-3.5 h-3.5 text-slate-400" />
                      <select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950/90 border border-slate-200 dark:border-white/10 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                      >
                        <option value="">
                          全部分类 ({stats?.categories.length ?? 0})
                        </option>
                        {(stats?.categories || []).map((cat) => (
                          <option key={cat.name} value={cat.name}>
                            {cat.name} ({cat.count})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {activeTab !== 'knowledge' && (
                      <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-slate-950/80 p-0.5 rounded-lg border border-slate-200 dark:border-white/10">
                        {[
                          { key: '', label: '全部状态', icon: null },
                          { key: 'todo', label: '待讨论', icon: Clock },
                          { key: 'discussing', label: '讨论中', icon: MessageSquare },
                          { key: 'done', label: '已攻克', icon: CheckCircle2 },
                          { key: 'review', label: '待二刷', icon: RotateCw },
                        ].map((tab) => {
                          const IconComp = tab.icon;
                          const active = selectedStatus === tab.key;
                          return (
                            <button
                              key={tab.key}
                              onClick={() => setSelectedStatus(tab.key)}
                              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs transition cursor-pointer ${
                                active
                                  ? 'bg-white text-slate-900 shadow-2xs font-medium dark:bg-slate-800 dark:text-white'
                                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                              }`}
                            >
                              {IconComp && <IconComp className="w-3 h-3" />}
                              <span>{tab.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <button
                      onClick={() => setStarredOnly(!starredOnly)}
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border transition cursor-pointer ${
                        starredOnly
                          ? 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:text-slate-900 dark:bg-slate-950/80 dark:text-slate-400 dark:border-white/10 dark:hover:text-slate-200'
                      }`}
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          starredOnly ? 'fill-amber-500 text-amber-500' : ''
                        }`}
                      />
                      <span>星标</span>
                    </button>

                    <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-white/10">
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                        className="bg-transparent text-xs text-slate-700 dark:text-slate-300 focus:outline-none"
                      >
                        <option value="newest">最新时间优先</option>
                        <option value="oldest">最早时间优先</option>
                        <option value="updated">最近更新优先</option>
                        <option value="id_asc">编号从小到大</option>
                      </select>
                    </div>

                    <button
                      onClick={() => setCollapseToolbar(true)}
                      className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      title="折叠此搜索工具条"
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ====== BOTTOM FIXED 3-PANE WORKBENCH ====== */}
          <section
            ref={workbenchRef}
            className="flex-1 min-h-0 flex flex-col lg:flex-row items-stretch overflow-hidden"
          >
            {/* ------ PANE 1: LEFT DIRECTORY SUMMARY LIST ------ */}
            <div
              style={{ flex: `${paneWidths[0]} 1 0%` }}
              className="max-lg:!flex-none max-lg:w-full min-w-0 h-full min-h-0 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 shadow-xs overflow-hidden flex flex-col"
            >
              <div className="shrink-0 px-3.5 py-2.5 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between bg-slate-50/80 dark:bg-slate-900/95">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  匹配{' '}
                  <strong className="text-slate-900 dark:text-white">
                    {questionSummaries.length}
                  </strong>{' '}
                  {activeTab === 'knowledge' ? '篇知识点' : '条目录'}
                </span>
                <span className="text-[11px] text-slate-400">点击单条按需加载</span>
              </div>

              <div
                onScroll={handleQuestionListScroll}
                className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100 dark:divide-white/5"
              >
                {questionSummaries.length === 0 ? (
                  <div className="p-10 text-center text-slate-400 text-xs">
                    {loading ? '正在加载目录索引...' : '当前筛选条件下暂无匹配记录'}
                  </div>
                ) : (
                  <>
                    {visibleQuestions.map((q) => {
                      const active = q.id === selectedQuestionId;
                      const isKn = q.item_type === 'knowledge';
                      const st = STATUS_META[q.status] || STATUS_META.todo;
                      return (
                        <div
                          key={q.id}
                          onClick={() => setSelectedQuestionId(q.id)}
                          className={`p-3 transition cursor-pointer relative ${
                            active
                              ? isKn
                                ? 'bg-violet-50/90 dark:bg-violet-500/12 border-l-[3px] border-l-violet-500'
                                : 'bg-indigo-50/90 dark:bg-indigo-500/12 border-l-[3px] border-l-indigo-500'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/45'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-300">
                                #{q.id}
                              </span>
                              {isKn ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-violet-100 text-violet-700 border border-violet-200 dark:bg-violet-500/20 dark:text-violet-300 dark:border-violet-500/30">
                                  <BookMarked className="w-2.5 h-2.5" />
                                  知识点
                                </span>
                              ) : (
                                <span
                                  className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${getCompanyBadgeClass(
                                    q.company
                                  )}`}
                                >
                                  {q.company}
                                  {q.interview_round ? ` · ${q.interview_round}` : ''}
                                </span>
                              )}
                              <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                {q.category}
                              </span>
                            </div>
                            <button
                              onClick={(e) =>
                                handleToggleStarSummary(q.id, q.is_starred, e)
                              }
                              className="text-slate-400 hover:text-amber-500 transition p-0.5 cursor-pointer"
                            >
                              <Star
                                className={`w-3.5 h-3.5 ${
                                  q.is_starred ? 'fill-amber-400 text-amber-500' : ''
                                }`}
                              />
                            </button>
                          </div>

                          <p className="text-[13px] font-medium text-slate-800 dark:text-slate-100 leading-snug line-clamp-2 mb-1.5">
                            {q.question_text}
                          </p>

                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                            <div className="flex items-center gap-1.5 truncate">
                              <span className="inline-flex items-center gap-1 shrink-0">
                                <Calendar className="w-3 h-3 text-slate-400" />
                                {q.question_date || '未知'}
                              </span>
                              {q.knowledge_tags.slice(0, 2).map((tag) => (
                                <span
                                  key={tag}
                                  className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 dark:bg-slate-800/80 dark:text-slate-400 truncate max-w-[88px]"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {isKn ? (
                                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-300/90">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                  <span>已结构化</span>
                                </span>
                              ) : (
                                <>
                                  {q.has_author_reference && (
                                    <span
                                      className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                      title="原帖含作者参考回答"
                                    >
                                      <Bookmark className="w-2.5 h-2.5" />
                                      参考
                                    </span>
                                  )}
                                  <span className="inline-flex items-center gap-1">
                                    <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                                    <span>{q.has_my_answer ? '已共创' : '待讨论'}</span>
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {visibleQuestionsCount < questionSummaries.length && (
                      <div className="p-3 text-center text-[11px] text-slate-400">
                        已显示 {visibleQuestionsCount} / {questionSummaries.length}{' '}
                        条，继续下滑自动加载更多...
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* ------ RESIZE HANDLE 1 (Left <-> Center) ------ */}
            <div
              onMouseDown={(e) => startResize('left', e)}
              onDoubleClick={resetPaneWidths}
              title="左右拖拽调整列表与正文宽度（双击恢复默认比例）"
              className="hidden lg:flex w-3 shrink-0 cursor-col-resize items-center justify-center group select-none"
            >
              <div
                className={`w-1 h-14 rounded-full flex items-center justify-center transition-all ${
                  activeSplitter === 'left'
                    ? 'bg-indigo-500 h-24 w-1.5'
                    : 'bg-slate-300/80 dark:bg-slate-700/80 group-hover:bg-indigo-400 dark:group-hover:bg-indigo-400 group-hover:h-20'
                }`}
              >
                <GripVertical className="w-3 h-3 text-slate-400 opacity-0 group-hover:opacity-100" />
              </div>
            </div>

            {/* ------ PANE 2: CENTER SINGLE-ITEM DETAIL CARD (On-Demand Loaded) ------ */}
            <div
              style={{ flex: `${paneWidths[1]} 1 0%` }}
              className="max-lg:!flex-none max-lg:w-full min-w-0 h-full min-h-0 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 shadow-xs overflow-hidden flex flex-col"
            >
              {detailLoading && !selectedQuestion ? (
                <div className="flex-1 flex items-center justify-center gap-2 text-xs text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
                  <span>正在按需加载条目详情...</span>
                </div>
              ) : !selectedQuestion ? (
                <div className="flex-1 flex items-center justify-center p-10 text-center text-slate-400 text-xs">
                  请从左侧目录选择一条记录查看详情
                </div>
              ) : (
                <>
                  {/* Fixed Top Meta Header inside Center Card */}
                  <div className="shrink-0 px-5 py-3 border-b border-slate-200/80 dark:border-white/10 bg-slate-50/60 dark:bg-slate-900/95 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-500/30 font-mono text-xs font-bold">
                        #{selectedQuestion.id}
                      </span>
                      {isKnowledgeCard ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-violet-50 text-violet-700 border border-violet-200 dark:bg-violet-500/20 dark:text-violet-300 dark:border-violet-500/35">
                          <BookMarked className="w-3.5 h-3.5" />
                          面试知识点 · 直接阅读
                        </span>
                      ) : (
                        <>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-cyan-50 text-cyan-700 border border-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-500/30">
                            <Target className="w-3 h-3" />
                            面试真题
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-md text-xs font-semibold border ${getCompanyBadgeClass(
                              selectedQuestion.company
                            )}`}
                          >
                            {selectedQuestion.company}
                          </span>
                        </>
                      )}
                      {selectedQuestion.department_or_role && (
                        <span className="px-2 py-0.5 rounded-md text-xs bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                          {selectedQuestion.department_or_role}
                        </span>
                      )}
                      {selectedQuestion.interview_round && (
                        <span className="px-2 py-0.5 rounded-md text-xs bg-slate-100 text-cyan-700 dark:bg-slate-800 dark:text-cyan-300">
                          {selectedQuestion.interview_round}
                        </span>
                      )}
                      {detailLoading && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-500" />
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {!isKnowledgeCard && (
                        <select
                          value={selectedQuestion.status}
                          onChange={(e) =>
                            handleStatusChange(
                              selectedQuestion,
                              e.target.value as QuestionStatus
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border focus:outline-none cursor-pointer ${
                            STATUS_META[selectedQuestion.status].badge
                          }`}
                        >
                          <option
                            value="todo"
                            className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                          >
                            待共创讨论
                          </option>
                          <option
                            value="discussing"
                            className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                          >
                            讨论进行中
                          </option>
                          <option
                            value="done"
                            className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                          >
                            已共创攻克
                          </option>
                          <option
                            value="review"
                            className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                          >
                            重点待二刷
                          </option>
                        </select>
                      )}
                      <button
                        onClick={() =>
                          handleToggleStarSummary(
                            selectedQuestion.id,
                            selectedQuestion.is_starred
                          )
                        }
                        className="p-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-800 dark:border-white/10 cursor-pointer"
                        title="加入重点星标"
                      >
                        <Star
                          className={`w-4 h-4 ${
                            selectedQuestion.is_starred
                              ? 'fill-amber-400 text-amber-500'
                              : 'text-slate-400'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Independent Scrollable Body inside Center Card */}
                  <div className="flex-1 min-h-0 overflow-y-auto p-5 flex flex-col gap-4">
                    <div>
                      <div className="flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400 mb-2">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-indigo-500 dark:text-cyan-400" />
                          {isKnowledgeCard ? '发布日期：' : '面经时间：'}
                          {selectedQuestion.question_date || '未标注'}
                        </span>
                        <span>·</span>
                        <span className="text-emerald-600 dark:text-emerald-300 font-medium">
                          {selectedQuestion.category}
                        </span>
                        {!isKnowledgeCard &&
                          selectedQuestion.source_image_indices.length > 0 && (
                            <>
                              <span>·</span>
                              <span className="text-indigo-600 dark:text-indigo-300">
                                原图第 {selectedQuestion.source_image_indices.join(', ')} 张
                              </span>
                            </>
                          )}
                      </div>

                      <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-relaxed">
                        {selectedQuestion.question_text}
                      </h2>

                      {selectedQuestion.knowledge_tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2.5">
                          {selectedQuestion.knowledge_tags.map((tag) => (
                            <span
                              key={tag}
                              onClick={() => setSearchQuery(tag)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs bg-slate-100 text-slate-700 border border-slate-200/80 hover:border-indigo-400 dark:bg-slate-800/90 dark:text-slate-300 dark:border-white/5 dark:hover:border-indigo-500/40 cursor-pointer"
                            >
                              <Tag className="w-3 h-3 text-indigo-500 dark:text-indigo-400" />
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {isKnowledgeCard ? (
                      <div className="rounded-xl border border-violet-200 dark:border-violet-500/25 bg-slate-50/60 dark:bg-slate-950/70 p-4">
                        <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-slate-200/80 dark:border-white/10">
                          <div className="flex items-center gap-2">
                            <BookOpen className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                            <span className="text-sm font-semibold text-slate-900 dark:text-white">
                              结构化知识笔记（多模态完整提炼）
                            </span>
                          </div>
                          {!editingAnswer && (
                            <button
                              onClick={() => handleStartEditAnswer(selectedQuestion)}
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-white/10 transition cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              编辑补充笔记
                            </button>
                          )}
                        </div>

                        {editingAnswer ? (
                          <div className="flex flex-col gap-3">
                            <textarea
                              rows={15}
                              value={draftAnswer}
                              onChange={(e) => setDraftAnswer(e.target.value)}
                              className="w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/15 p-3 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-violet-500 font-mono leading-relaxed"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                onClick={() => setEditingAnswer(false)}
                                className="px-3 py-1.5 rounded-lg text-xs bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
                              >
                                取消
                              </button>
                              <button
                                onClick={handleSaveAnswer}
                                disabled={savingAnswer}
                                className="px-4 py-1.5 rounded-lg text-xs font-medium bg-violet-600 hover:bg-violet-500 text-white cursor-pointer"
                              >
                                {savingAnswer ? '保存中...' : '保存知识笔记'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="markdown-body text-sm">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                              {knowledgeBody || '暂无结构化知识正文'}
                            </ReactMarkdown>
                          </div>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-500/25 bg-slate-50/70 dark:bg-slate-950/65 p-4">
                          <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
                            <div className="flex items-center gap-2">
                              <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                                我与 Agent 的共创深度解析
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() =>
                                  copyText(
                                    `discuss-${selectedQuestion.id}`,
                                    buildAgentDiscussPrompt(selectedQuestion)
                                  )
                                }
                                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs transition cursor-pointer"
                              >
                                {copiedId === `discuss-${selectedQuestion.id}` ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    已复制，去对话框粘贴开聊
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    复制与 Agent 讨论指令
                                  </>
                                )}
                              </button>
                              {!editingAnswer && (
                                <button
                                  onClick={() => handleStartEditAnswer(selectedQuestion)}
                                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-white/10 transition cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  {selectedQuestion.my_answer ? '编辑' : '手动记录'}
                                </button>
                              )}
                            </div>
                          </div>

                          {editingAnswer ? (
                            <div className="flex flex-col gap-3">
                              <div>
                                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                                  正式回答（支持 Markdown）
                                </label>
                                <textarea
                                  rows={8}
                                  value={draftAnswer}
                                  onChange={(e) => setDraftAnswer(e.target.value)}
                                  placeholder="与 Agent 讨论后可直接由 Agent 通过 CLI 写入，也可在此手动编辑..."
                                  className="w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/15 p-3 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500 font-mono leading-relaxed"
                                />
                              </div>
                              <div>
                                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                                  面试官追问链 & 踩坑笔记（可选）
                                </label>
                                <textarea
                                  rows={3}
                                  value={draftNotes}
                                  onChange={(e) => setDraftNotes(e.target.value)}
                                  placeholder="记录延伸追问、原帖参考勘误或个人项目结合点..."
                                  className="w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/15 p-2.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                                />
                              </div>
                              <div className="flex justify-end gap-2">
                                <button
                                  onClick={() => setEditingAnswer(false)}
                                  className="px-3 py-1.5 rounded-lg text-xs bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
                                >
                                  取消
                                </button>
                                <button
                                  onClick={handleSaveAnswer}
                                  disabled={savingAnswer}
                                  className="px-4 py-1.5 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                                >
                                  {savingAnswer ? '保存中...' : '保存共创答案'}
                                </button>
                              </div>
                            </div>
                          ) : selectedQuestion.my_answer ? (
                            <div className="space-y-3">
                              <div className="markdown-body text-sm">
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                  {selectedQuestion.my_answer}
                                </ReactMarkdown>
                              </div>
                              {selectedQuestion.discussion_notes && (
                                <div className="rounded-lg bg-indigo-50 border border-indigo-200/80 p-3 text-xs text-indigo-900 dark:bg-indigo-950/40 dark:border-indigo-500/20 dark:text-indigo-200/90">
                                  <div className="font-semibold text-indigo-700 dark:text-indigo-300 mb-1 flex items-center gap-1.5">
                                    <MessageSquare className="w-3.5 h-3.5" />
                                    追问扩展与讨论笔记
                                  </div>
                                  <div className="whitespace-pre-wrap leading-relaxed">
                                    {selectedQuestion.discussion_notes}
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/15 bg-white/80 dark:bg-slate-900/50 p-5 text-center">
                              <MessageSquarePlus className="w-6 h-6 text-indigo-500 dark:text-indigo-400/80 mx-auto mb-2" />
                              <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                                本真题处于「留白待共创」状态（Agent 提取时严禁代写答案）
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto leading-relaxed">
                                点击右上角「复制与 Agent 讨论指令」发给 Agent，一起结合右侧原帖图文拆解考察意图、推敲高分答法后再落库。
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-slate-950/45 overflow-hidden">
                          <button
                            onClick={() => setShowAuthorRef(!showAuthorRef)}
                            className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-slate-100/70 dark:hover:bg-slate-800/40 transition cursor-pointer"
                          >
                            <div className="flex items-center gap-2">
                              <FileText className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                                原帖作者回答摘录（仅作参考，未经校验）
                              </span>
                              {selectedQuestion.author_reference ? (
                                <span className="text-[11px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                                  点击{showAuthorRef ? '收起' : '展开'}
                                </span>
                              ) : (
                                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                                  原帖仅列出题目，未附解答
                                </span>
                              )}
                            </div>
                            <ChevronDown
                              className={`w-4 h-4 text-slate-400 transition-transform ${
                                showAuthorRef ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                          {showAuthorRef && (
                            <div className="px-4 pb-3.5 pt-2 border-t border-slate-200/70 dark:border-white/5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                              {selectedQuestion.author_reference ||
                                '原帖图片与正文中作者未提供该题的参考答案。'}
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* ------ RESIZE HANDLE 2 (Center <-> Right) ------ */}
            <div
              onMouseDown={(e) => startResize('right', e)}
              onDoubleClick={resetPaneWidths}
              title="左右拖拽调整正文与原帖媒体栏宽度（双击恢复默认比例）"
              className="hidden lg:flex w-3 shrink-0 cursor-col-resize items-center justify-center group select-none"
            >
              <div
                className={`w-1 h-14 rounded-full flex items-center justify-center transition-all ${
                  activeSplitter === 'right'
                    ? 'bg-indigo-500 h-24 w-1.5'
                    : 'bg-slate-300/80 dark:bg-slate-700/80 group-hover:bg-indigo-400 dark:group-hover:bg-indigo-400 group-hover:h-20'
                }`}
              >
                <GripVertical className="w-3 h-3 text-slate-400 opacity-0 group-hover:opacity-100" />
              </div>
            </div>

            {/* ------ PANE 3: RIGHT ORIGINAL MEDIA GALLERY CARD ------ */}
            <div
              style={{ flex: `${paneWidths[2]} 1 0%` }}
              className="max-lg:!flex-none max-lg:w-full min-w-0 h-full min-h-0 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 shadow-xs overflow-hidden flex flex-col"
            >
              <div className="shrink-0 px-3.5 py-2.5 border-b border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-slate-900/95 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 min-w-0">
                  {selectedQuestion?.source_media_type === 'video' ? (
                    <Film className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400 shrink-0" />
                  ) : (
                    <ImageIcon className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                  )}
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                    {isCurrentVideo
                      ? '原帖无水印视频回看'
                      : `原帖图文对照${
                          mediaFiles.length > 0
                            ? ` (${activeMediaIdx + 1} / ${mediaFiles.length})`
                            : ''
                        }`}
                  </span>
                  {selectedQuestion &&
                    !isCurrentVideo &&
                    selectedQuestion.source_image_indices.includes(
                      activeMediaIdx + 1
                    ) && (
                      <span className="shrink-0 inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-cyan-50 text-cyan-700 border border-cyan-200 dark:bg-cyan-500/20 dark:text-cyan-300 dark:border-cyan-500/30">
                        <Target className="w-2.5 h-2.5" />
                        出处页
                      </span>
                    )}
                </div>
                {selectedQuestion?.source_url && (
                  <a
                    href={selectedQuestion.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 inline-flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-500 dark:text-indigo-300 dark:hover:text-indigo-200"
                  >
                    抖音原帖
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto p-3.5 flex flex-col gap-3">
                {!selectedQuestion ? (
                  <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
                    未选择条目
                  </div>
                ) : (
                  <>
                    {currentMediaUrl ? (
                      <div
                        className={`relative group rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden flex items-center justify-center min-h-[260px] max-h-[440px] ${
                          isCurrentVideo
                            ? 'bg-slate-950'
                            : 'bg-slate-100/90 dark:bg-slate-950'
                        }`}
                      >
                        {isCurrentVideo ? (
                          <video
                            key={currentMediaUrl}
                            src={currentMediaUrl}
                            poster={posterUrl}
                            controls
                            preload="none"
                            className="max-h-[420px] w-full object-contain bg-black"
                          />
                        ) : (
                          <img
                            key={currentMediaUrl}
                            src={currentMediaUrl}
                            alt="抖音原帖图片"
                            decoding="async"
                            onClick={() => setLightboxUrl(currentMediaUrl)}
                            className="max-h-[420px] w-full object-contain cursor-zoom-in select-none"
                          />
                        )}

                        {!isCurrentVideo && (
                          <button
                            onClick={() => setLightboxUrl(currentMediaUrl)}
                            className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-black/60 hover:bg-black/80 text-white opacity-0 group-hover:opacity-100 transition cursor-pointer"
                            title="全屏放大查看清晰原图"
                          >
                            <Maximize2 className="w-4 h-4" />
                          </button>
                        )}

                        {!isCurrentVideo && mediaFiles.length > 1 && (
                          <>
                            <button
                              onClick={() =>
                                setActiveMediaIdx(
                                  (prev) =>
                                    (prev - 1 + mediaFiles.length) % mediaFiles.length
                                )
                              }
                              className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/65 hover:bg-black/85 text-white border border-white/15 cursor-pointer"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() =>
                                setActiveMediaIdx(
                                  (prev) => (prev + 1) % mediaFiles.length
                                )
                              }
                              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/65 hover:bg-black/85 text-white border border-white/15 cursor-pointer"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 p-8 text-center text-xs text-slate-400">
                        该条目为长文正文或暂无本地媒体
                      </div>
                    )}

                    {/* Lazy Thumbnail Strip */}
                    {selectedQuestion.source_media_type !== 'video' &&
                      mediaFiles.length > 1 && (
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 shrink-0">
                          {mediaFiles.map((rel, idx) => {
                            const isHit = selectedQuestion.source_image_indices.includes(
                              idx + 1
                            );
                            return (
                              <button
                                key={rel}
                                onClick={() => setActiveMediaIdx(idx)}
                                className={`relative shrink-0 w-11 h-13 rounded-lg overflow-hidden border transition cursor-pointer ${
                                  idx === activeMediaIdx
                                    ? 'border-indigo-500 ring-2 ring-indigo-500/40'
                                    : isHit
                                    ? 'border-cyan-500/70'
                                    : 'border-slate-200 dark:border-white/10 opacity-65 hover:opacity-100'
                                }`}
                              >
                                <ViewportLazyImage
                                  src={`/media/${rel}`}
                                  alt={`thumb-${idx + 1}`}
                                  className="w-full h-full object-cover"
                                />
                                <span className="absolute bottom-0 right-0 px-1 text-[9px] bg-black/75 text-white">
                                  {idx + 1}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                    {/* Original Post Author & Description */}
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-white/10 p-3 text-xs">
                      <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1.5">
                        <span>
                          原作者：
                          <strong className="text-slate-800 dark:text-slate-200">
                            @{selectedQuestion.source_author_name || '未知'}
                          </strong>
                        </span>
                        <span>
                          {(selectedQuestion.source_published_at || '').slice(0, 10)}
                        </span>
                      </div>
                      {selectedQuestion.source_desc_text && (
                        <div>
                          <p
                            className={`text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed ${
                              showSourceDesc ? '' : 'line-clamp-5'
                            }`}
                          >
                            {selectedQuestion.source_desc_text}
                          </p>
                          {selectedQuestion.source_desc_text.length > 130 && (
                            <button
                              onClick={() => setShowSourceDesc(!showSourceDesc)}
                              className="text-indigo-600 dark:text-indigo-300 hover:underline mt-1 cursor-pointer"
                            >
                              {showSourceDesc ? '收起全文' : '展开原帖完整简介/长文正文'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </section>
        </main>
      ) : (
        /* ====== TAB: SYNCED DOUYIN COLLECTION SOURCES ARCHIVE (Viewport Lazy Images + Progressive Scroll) ====== */
        <main className="flex-1 min-h-0 max-w-[1920px] w-full mx-auto px-4 py-3 flex flex-col gap-3">
          <div className="shrink-0 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                抖音收藏源本地永久归档库（共 {sourceSummaries.length} 条 · 可视范围渐进懒加载）
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                无水印图文、长文 Markdown 与原视频永久保存在{' '}
                <code className="text-indigo-600 dark:text-indigo-300">
                  data/raw/&lt;aweme_id&gt;/
                </code>
                ，图片随滚动进入视口时按需解码加载。
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setAddSourceFeedback(null);
                  setShowAddUrlModal(true);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                通过抖音 URL 添加来源
              </button>
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950/80 p-1 rounded-lg border border-slate-200 dark:border-white/10">
                {[
                  { key: '', label: '全部作品' },
                  { key: 'extracted', label: '已提取' },
                  { key: 'pending', label: '待提取' },
                  { key: 'skipped', label: '已跳过' },
                ].map((f) => (
                  <button
                    key={f.key}
                    onClick={() => setSourceStatusFilter(f.key)}
                    className={`px-2.5 py-1 rounded-md text-xs transition cursor-pointer ${
                      sourceStatusFilter === f.key
                        ? 'bg-indigo-600 text-white font-medium'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div
            ref={sourcesScrollRef}
            className="flex-1 min-h-0 overflow-y-auto pr-1"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3.5">
              {visibleSources.map((src) => {
                const cover = src.cover_file;
                return (
                  <div
                    key={src.aweme_id}
                    onClick={() => handleOpenSourcePreview(src.aweme_id)}
                    className="group rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 overflow-hidden hover:border-indigo-400 dark:hover:border-indigo-500/40 transition flex flex-col cursor-pointer shadow-2xs"
                  >
                    <div className="relative h-44 bg-slate-100 dark:bg-slate-950 overflow-hidden">
                      {cover && !cover.endsWith('.mp4') ? (
                        <ViewportLazyImage
                          src={`/media/${cover}`}
                          alt={src.desc_preview}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                          {src.has_mp4 ? '本地无水印视频' : '长文作品'}
                        </div>
                      )}
                      <div className="absolute top-2 left-2 flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-black/70 text-white backdrop-blur-md">
                          {src.media_type === 'note' ? (
                            <>
                              <ImageIcon className="w-3 h-3" />
                              图文 ({src.media_count})
                            </>
                          ) : (
                            <>
                              <Film className="w-3 h-3" />
                              {src.has_mp4 ? '视频 (本地mp4)' : '视频'}
                            </>
                          )}
                        </span>
                      </div>
                      <div className="absolute top-2 right-2">
                        {src.extract_status === 'extracted' ? (
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-500 text-white">
                            已提取 ({src.question_count || 0})
                          </span>
                        ) : src.extract_status === 'pending' ? (
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-500 text-slate-950">
                            待提取
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md text-[11px] bg-slate-800/90 text-slate-300">
                            已跳过
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                      <p className="text-xs text-slate-700 dark:text-slate-200 line-clamp-2 leading-relaxed">
                        {src.desc_preview || '（无标题文案，内容在图片中）'}
                      </p>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-white/5">
                        <span className="truncate max-w-[130px]">@{src.author_name}</span>
                        <span>{(src.published_at || '').slice(0, 10)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {visibleSourcesCount < sourceSummaries.length && (
              <div
                ref={sourcesSentinelRef}
                className="py-6 text-center text-xs text-slate-400 flex items-center justify-center gap-2"
              >
                <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-500" />
                <span>
                  已渲染 {visibleSourcesCount} / {sourceSummaries.length}{' '}
                  个归档卡片，滚动自动加载下一批...
                </span>
              </div>
            )}
          </div>
        </main>
      )}

      {/* Loading Indicator for On-Demand Source Modal */}
      {previewSourceLoading && (
        <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs flex items-center justify-center">
          <div className="px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 shadow-lg flex items-center gap-2 text-xs">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
            <span>正在按需加载源作品详情...</span>
          </div>
        </div>
      )}

      {/* Modal: Add Source by Douyin URL / Share Text */}
      {showAddUrlModal && (
        <div
          onClick={() => setShowAddUrlModal(false)}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 rounded-2xl max-w-lg w-full p-5 shadow-xl"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Link2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  通过抖音 URL / 分享口令主动添加信息源
                </h3>
              </div>
              <button
                onClick={() => setShowAddUrlModal(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 mb-3 leading-relaxed">
              支持粘贴抖音网页链接（
              <code className="text-indigo-600 dark:text-indigo-300">/video/...</code>、
              <code className="text-indigo-600 dark:text-indigo-300">/note/...</code>、
              <code className="text-indigo-600 dark:text-indigo-300">?modal_id=...</code>
              ）或抖音 App 复制的整段短链分享口令。也可在终端使用{' '}
              <code className="text-indigo-600 dark:text-indigo-300">
                iskill source add "&lt;链接&gt;"
              </code>
              。
            </p>

            <form onSubmit={handleAddSourceUrl} className="flex flex-col gap-3">
              <textarea
                rows={3}
                value={newSourceUrl}
                onChange={(e) => setNewSourceUrl(e.target.value)}
                placeholder="在此粘贴抖音链接或分享口令文本..."
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-white/15 p-3 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
              />

              {addSourceFeedback && (
                <div
                  className={`rounded-xl p-3 text-xs border ${
                    addSourceFeedback.ok
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                      : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30'
                  }`}
                >
                  <div>{addSourceFeedback.msg}</div>
                  {addSourceFeedback.ok && addSourceFeedback.awemeId && (
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          `extract-new-${addSourceFeedback.awemeId}`,
                          `请用多模态读取刚刚手动添加的抖音作品 ${addSourceFeedback.awemeId}：若是真实面试经历题单请按 question 客观拆题留白；若是知识讲解作品请按 knowledge 直接结构化整理全文入库！`
                        )
                      }
                      className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 text-white text-[11px] font-medium hover:bg-emerald-500 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      {copiedId === `extract-new-${addSourceFeedback.awemeId}`
                        ? '已复制 Agent 多模态提取指令'
                        : '复制给 Agent 的多模态提取指令'}
                    </button>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddUrlModal(false)}
                  className="px-3 py-1.5 rounded-lg text-xs bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
                >
                  关闭
                </button>
                <button
                  type="submit"
                  disabled={addingSource || !newSourceUrl.trim()}
                  className="px-4 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white cursor-pointer"
                >
                  {addingSource ? '正在解析并下载归档...' : '下载并添加至本地源'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Source Item Modal Preview */}
      {previewSource && (
        <div
          onClick={() => setPreviewSource(null)}
          className="fixed inset-0 z-40 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 rounded-2xl max-w-4xl w-full max-h-[88vh] overflow-hidden flex flex-col shadow-2xl"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  @{previewSource.author_name}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  · {(previewSource.published_at || '').slice(0, 10)} · ID:{' '}
                  {previewSource.aweme_id}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewSource.url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2.5 py-1 rounded-lg text-xs bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 inline-flex items-center gap-1"
                >
                  原帖 <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  onClick={() => setPreviewSource(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-slate-950 rounded-xl border border-slate-200 dark:border-white/10 p-3 flex flex-col items-center justify-center min-h-[320px] relative">
                {previewSource.media_files[previewSourceImgIdx]?.endsWith('.mp4') ? (
                  <video
                    src={`/media/${previewSource.media_files[previewSourceImgIdx]}`}
                    controls
                    preload="metadata"
                    className="max-h-[440px] w-full object-contain"
                  />
                ) : previewSource.media_files[previewSourceImgIdx] ? (
                  <img
                    src={`/media/${previewSource.media_files[previewSourceImgIdx]}`}
                    alt="preview"
                    decoding="async"
                    className="max-h-[440px] object-contain"
                  />
                ) : (
                  <span className="text-xs text-slate-500">无媒体预览</span>
                )}
                {previewSource.media_files.length > 1 && (
                  <div className="flex items-center gap-2 mt-3">
                    <button
                      onClick={() =>
                        setPreviewSourceImgIdx(
                          (i) =>
                            (i - 1 + previewSource.media_files.length) %
                            previewSource.media_files.length
                        )
                      }
                      className="px-2.5 py-1 rounded bg-slate-800 text-xs text-white cursor-pointer"
                    >
                      上一项
                    </button>
                    <span className="text-xs text-slate-400">
                      {previewSourceImgIdx + 1} / {previewSource.media_files.length}
                    </span>
                    <button
                      onClick={() =>
                        setPreviewSourceImgIdx(
                          (i) => (i + 1) % previewSource.media_files.length
                        )
                      }
                      className="px-2.5 py-1 rounded bg-slate-800 text-xs text-white cursor-pointer"
                    >
                      下一项
                    </button>
                  </div>
                )}
              </div>
              <div className="flex flex-col gap-3 text-xs text-slate-700 dark:text-slate-300">
                <div className="font-semibold text-slate-900 dark:text-white text-sm">
                  原帖简介与长文正文
                </div>
                <div className="whitespace-pre-wrap leading-relaxed bg-slate-50 dark:bg-slate-950/70 p-3.5 rounded-xl border border-slate-200 dark:border-white/10 max-h-[420px] overflow-y-auto">
                  {previewSource.desc_text || '（无文字描述）'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Image Zoom Lightbox */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 cursor-zoom-out"
        >
          <img
            src={lightboxUrl}
            alt="Zoomed original"
            className="max-w-full max-h-[94vh] object-contain rounded-lg shadow-2xl"
          />
          <button
            onClick={() => setLightboxUrl(null)}
            className="fixed top-5 right-5 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
      )}
    </div>
  );
}
