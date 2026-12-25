import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowRightLeft,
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
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Film,
  Filter,
  Flame,
  FolderSync,
  GripVertical,
  Hash,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Link2,
  Loader2,
  Lock,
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
  Share,
  Shuffle,
  Smartphone,
  Sparkles,
  Star,
  Sun,
  Tag,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import {
  addSourceByUrl,
  checkAuthSession,
  deleteQuestionById,
  fetchQuestionDetail,
  fetchQuestionSummaries,
  fetchSourceDetail,
  fetchSourceSummaries,
  fetchStats,
  logoutSession,
  patchQuestion,
  purgeSourceQuestions,
  putAnswer,
} from './api';
import LockScreen from './LockScreen';
import MobileWorkspace from './MobileWorkspace';
import type {
  DashboardStats,
  Question,
  QuestionStatus,
  QuestionSummary,
  SourceItem,
  SourceSummary,
} from './types';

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
const VIRTUAL_ROW_HEIGHT = 108;
const VIRTUAL_OVERSCAN = 8;
const SOURCE_PAGE_CHUNK = 15;

function summaryToOptimisticQuestion(s: QuestionSummary): Question {
  return {
    id: s.id,
    source_aweme_id: s.source_aweme_id,
    source_image_indices: [],
    item_type: s.item_type,
    question_text: s.question_text,
    company: s.company,
    department_or_role: s.department_or_role,
    interview_round: s.interview_round,
    question_date: s.question_date,
    category: s.category,
    knowledge_tags: s.knowledge_tags,
    author_reference: null,
    my_answer: null,
    discussion_notes: null,
    status: s.status,
    is_starred: s.is_starred,
    created_at: s.updated_at,
    updated_at: s.updated_at,
    answered_at: null,
    source_media_files: [],
  };
}

const QuestionSummaryRow = React.memo(function QuestionSummaryRow({
  q,
  active,
  selectedTag,
  onSelect,
  onToggleTag,
  onToggleStar,
}: {
  q: QuestionSummary;
  active: boolean;
  selectedTag: string;
  onSelect: (id: number) => void;
  onToggleTag: (tag: string) => void;
  onToggleStar: (id: number, currentStarred: boolean, e: React.MouseEvent) => void;
}) {
  const isKn = q.item_type === 'knowledge';
  const st = STATUS_META[q.status] || STATUS_META.todo;
  return (
    <div
      data-qid={q.id}
      style={{ height: VIRTUAL_ROW_HEIGHT }}
      onClick={() => onSelect(q.id)}
      className={`box-border px-3 py-2.5 flex flex-col justify-between border-b border-slate-100 dark:border-white/5 transition-colors cursor-pointer relative ${
        active
          ? isKn
            ? 'bg-violet-50/90 dark:bg-violet-500/12 border-l-[3px] border-l-violet-500'
            : 'bg-indigo-50/90 dark:bg-indigo-500/12 border-l-[3px] border-l-indigo-500'
          : 'hover:bg-slate-50 dark:hover:bg-slate-800/45'
      }`}
    >
      <div className="flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
          <span className="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-300 shrink-0">
            #{q.id}
          </span>
          {isKn ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-violet-100 text-violet-700 border border-violet-200 dark:bg-violet-500/20 dark:text-violet-300 dark:border-violet-500/30 shrink-0">
              <BookMarked className="w-2.5 h-2.5" />
              知识点
            </span>
          ) : (
            <span
              className={`text-[11px] font-medium px-2 py-0.5 rounded-md border truncate max-w-[140px] ${getCompanyBadgeClass(
                q.company
              )}`}
            >
              {q.company}
              {q.interview_round ? ` · ${q.interview_round}` : ''}
            </span>
          )}
          <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 truncate">
            {q.category}
          </span>
        </div>
        <button
          onClick={(e) => onToggleStar(q.id, q.is_starred, e)}
          className="text-slate-400 hover:text-amber-500 transition p-0.5 cursor-pointer shrink-0"
        >
          <Star
            className={`w-3.5 h-3.5 ${
              q.is_starred ? 'fill-amber-400 text-amber-500' : ''
            }`}
          />
        </button>
      </div>

      <p className="text-[13px] font-medium text-slate-800 dark:text-slate-100 leading-snug line-clamp-2 my-0.5">
        {q.question_text}
      </p>

      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
        <div className="flex items-center gap-1.5 truncate">
          <span className="inline-flex items-center gap-1 shrink-0">
            <Calendar className="w-3 h-3 text-slate-400" />
            {q.question_date || '未知'}
          </span>
          {q.knowledge_tags.slice(0, 2).map((tag) => (
            <span
              key={tag}
              onClick={(e) => {
                e.stopPropagation();
                onToggleTag(tag);
              }}
              className={`px-1.5 py-0.2 rounded truncate max-w-[92px] hover:underline ${
                selectedTag === tag
                  ? 'bg-orange-100 text-orange-800 dark:bg-orange-500/25 dark:text-orange-200 font-medium'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800/80 dark:text-slate-400'
              }`}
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
                <span>
                  {q.status === 'review'
                    ? '待二刷'
                    : q.has_my_answer
                    ? '已共创'
                    : '待讨论'}
                </span>
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
});

export default function App() {
  // Single-Password Gate State (default disabled unless user enables auth on backend)
  const [authEnabled, setAuthEnabled] = useState<boolean>(false);
  const [authState, setAuthState] = useState<'checking' | 'locked' | 'authenticated'>(
    'checking'
  );

  // Responsive Viewport Mode (< 1024px renders Native Mobile/PWA Dual-Layer UI)
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(max-width: 1023px)').matches
      : false
  );
  const [mobileView, setMobileView] = useState<'list' | 'detail'>('list');

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const handler = (e: MediaQueryListEvent) => setIsMobileViewport(e.matches);
    setIsMobileViewport(mq.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // PWA Install Prompt & Standalone Detection
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<any>(null);
  const [isStandalonePwa, setIsStandalonePwa] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(display-mode: standalone)').matches ||
        Boolean((window.navigator as any).standalone)
      : false
  );
  const [showPwaGuideModal, setShowPwaGuideModal] = useState<boolean>(false);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
    };
    const onAppInstalled = () => {
      setDeferredInstallPrompt(null);
      setIsStandalonePwa(true);
      setShowPwaGuideModal(false);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const handleTriggerInstallPwa = useCallback(async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice.catch(() => null);
      if (choice?.outcome === 'accepted') {
        setDeferredInstallPrompt(null);
      }
      return;
    }
    setShowPwaGuideModal(true);
  }, [deferredInstallPrompt]);

  // Theme (Light / Dark) + Dynamic Mobile Status Bar theme-color Sync
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('iskill_theme');
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('iskill_theme', theme);
    const metaTheme = document.getElementById('iskill-theme-color');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#020617' : '#f1f5f9');
    }
  }, [theme]);

  // Initial Auth Session Check & Global 401 Interceptor
  useEffect(() => {
    checkAuthSession().then(({ authEnabled: enabled, authenticated }) => {
      setAuthEnabled(enabled);
      setAuthState(authenticated ? 'authenticated' : 'locked');
    });
    const onUnauthorized = () => {
      setAuthEnabled(true);
      setAuthState('locked');
    };
    window.addEventListener('iskill:unauthorized', onUnauthorized);
    return () => window.removeEventListener('iskill:unauthorized', onUnauthorized);
  }, []);

  // Blind Recall Mode (二刷盲测)
  const [blindMode, setBlindMode] = useState<boolean>(
    () => localStorage.getItem('iskill_blind_mode') === '1'
  );
  const [revealedIds, setRevealedIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    localStorage.setItem('iskill_blind_mode', blindMode ? '1' : '0');
    if (blindMode) {
      setRevealedIds(new Set());
    }
  }, [blindMode]);

  // Capsule Wall Mode: 'company' (or 'category' in knowledge tab) vs 'hot_tags' (高频考点词条)
  const [capsuleMode, setCapsuleMode] = useState<'primary' | 'tags'>('primary');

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
  const leftListScrollRef = useRef<HTMLDivElement | null>(null);
  const centerBodyScrollRef = useRef<HTMLDivElement | null>(null);
  const [leftScrollTop, setLeftScrollTop] = useState<number>(0);
  const [leftViewportHeight, setLeftViewportHeight] = useState<number>(760);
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

  // Core Data State
  const [activeTab, setActiveTab] = useState<'all' | 'question' | 'knowledge' | 'sources'>(
    'question'
  );
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [questionSummaries, setQuestionSummaries] = useState<QuestionSummary[]>([]);
  const summariesMapRef = useRef<Map<number, QuestionSummary>>(new Map());

  useEffect(() => {
    const m = new Map<number, QuestionSummary>();
    for (const s of questionSummaries) {
      m.set(s.id, s);
    }
    summariesMapRef.current = m;
  }, [questionSummaries]);

  useEffect(() => {
    const el = leftListScrollRef.current;
    if (!el) return;
    const updateHeight = () => {
      if (el.clientHeight > 0) setLeftViewportHeight(el.clientHeight);
    };
    updateHeight();
    const ro = new ResizeObserver(updateHeight);
    ro.observe(el);
    return () => ro.disconnect();
  }, [activeTab, authState, isMobileViewport, mobileView]);

  // Single selected item detail (on-demand)
  const [selectedQuestionId, setSelectedQuestionId] = useState<number | null>(null);
  const [selectedQuestion, setSelectedQuestion] = useState<Question | null>(null);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const detailCacheRef = useRef<Map<number, Question>>(new Map());

  // Lightweight source summaries
  const [sourceSummaries, setSourceSummaries] = useState<SourceSummary[]>([]);
  const [visibleSourcesCount, setVisibleSourcesCount] = useState<number>(
    SOURCE_PAGE_CHUNK
  );
  const [loading, setLoading] = useState<boolean>(true);

  // Filters
  const [selectedCompany, setSelectedCompany] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedTag, setSelectedTag] = useState<string>('');
  const [selectedSourceId, setSelectedSourceId] = useState<string>('');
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
  const [purgingSource, setPurgingSource] = useState<boolean>(false);

  const currentItemTypeFilter =
    activeTab === 'question' || activeTab === 'knowledge' ? activeTab : undefined;

  const refreshStatsOnly = useCallback(async () => {
    const st = await fetchStats({
      item_type: currentItemTypeFilter,
      company: selectedCompany || undefined,
      category: selectedCategory || undefined,
    });
    setStats(st);
  }, [currentItemTypeFilter, selectedCompany, selectedCategory]);

  const loadDirectorySummaries = useCallback(
    async (preserveSelection = true) => {
      setLoading(true);
      try {
        const effectiveStatus =
          activeTab === 'knowledge' ? undefined : selectedStatus || undefined;

        const [st, summaries] = await Promise.all([
          fetchStats({
            item_type: currentItemTypeFilter,
            company: selectedCompany || undefined,
            category: selectedCategory || undefined,
          }),
          fetchQuestionSummaries({
            company: selectedCompany || undefined,
            category: selectedCategory || undefined,
            tag: selectedTag || undefined,
            item_type: currentItemTypeFilter,
            status: effectiveStatus,
            starred_only: starredOnly,
            search: searchQuery || undefined,
            source_aweme_id: selectedSourceId || undefined,
            sort_by: sortBy,
          }),
        ]);
        setStats(st);
        setQuestionSummaries(summaries);
        if (!preserveSelection) {
          setLeftScrollTop(0);
          if (leftListScrollRef.current) {
            leftListScrollRef.current.scrollTop = 0;
          }
        }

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
    },
    [
      activeTab,
      currentItemTypeFilter,
      selectedCompany,
      selectedCategory,
      selectedTag,
      selectedSourceId,
      selectedStatus,
      starredOnly,
      searchQuery,
      sortBy,
    ]
  );

  const loadSourcesList = useCallback(async () => {
    setLoading(true);
    try {
      const [st, list] = await Promise.all([
        fetchStats({ item_type: currentItemTypeFilter }),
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
  }, [currentItemTypeFilter, sourceStatusFilter]);

  useEffect(() => {
    if (authState !== 'authenticated') return;
    if (activeTab === 'sources') {
      loadSourcesList();
      return;
    }
    const timer = setTimeout(() => {
      loadDirectorySummaries(false);
    }, 70);
    return () => clearTimeout(timer);
  }, [
    authState,
    activeTab,
    selectedCompany,
    selectedCategory,
    selectedTag,
    selectedSourceId,
    selectedStatus,
    starredOnly,
    searchQuery,
    sortBy,
  ]);

  useEffect(() => {
    if (authState !== 'authenticated') return;
    if (activeTab === 'sources') {
      loadSourcesList();
    }
  }, [authState, sourceStatusFilter]);

  // Auto silent refresh when user returns from Agent terminal/GUI to Browser window!
  useEffect(() => {
    if (authState !== 'authenticated') return;
    const onWindowFocus = () => {
      if (editingAnswer) return;
      if (selectedQuestionId) {
        detailCacheRef.current.delete(selectedQuestionId);
        fetchQuestionDetail(selectedQuestionId)
          .then((detail) => {
            detailCacheRef.current.set(detail.id, detail);
            setSelectedQuestion(detail);
          })
          .catch(() => {});
      }
      if (activeTab === 'sources') {
        loadSourcesList();
      } else {
        loadDirectorySummaries(true);
      }
    };
    window.addEventListener('focus', onWindowFocus);
    return () => window.removeEventListener('focus', onWindowFocus);
  }, [
    authState,
    activeTab,
    selectedQuestionId,
    editingAnswer,
    loadDirectorySummaries,
    loadSourcesList,
  ]);

  // On-Demand Single-Item Detail Loader (with 0ms Optimistic Instant Switch!)
  useEffect(() => {
    if (authState !== 'authenticated') return;
    if (!selectedQuestionId) {
      setSelectedQuestion(null);
      setDetailLoading(false);
      return;
    }

    setEditingAnswer(false);
    setShowAuthorRef(false);
    setShowSourceDesc(false);
    centerBodyScrollRef.current?.scrollTo({ top: 0 });

    const cached = detailCacheRef.current.get(selectedQuestionId);
    if (cached) {
      setSelectedQuestion(cached);
      setDetailLoading(false);
      return;
    }

    // 0ms 乐观渲染：立即用内存目录索引展示题号、公司、题干、分类与标签，消除等待感
    const optimisticSummary = summariesMapRef.current.get(selectedQuestionId);
    if (optimisticSummary) {
      setSelectedQuestion(summaryToOptimisticQuestion(optimisticSummary));
    }

    const controller = new AbortController();
    setDetailLoading(true);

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

  // O(1) Virtual List Scroll Helper (短距离平滑，长距离瞬时跳转零掉帧)
  const scrollLeftIndexIntoView = useCallback((idx: number) => {
    const container = leftListScrollRef.current;
    if (!container || idx < 0) return;
    const itemTop = idx * VIRTUAL_ROW_HEIGHT;
    const itemBottom = itemTop + VIRTUAL_ROW_HEIGHT;
    const viewTop = container.scrollTop;
    const viewBottom = viewTop + container.clientHeight;
    if (itemTop >= viewTop && itemBottom <= viewBottom) return;

    const centeredTop = Math.max(
      0,
      itemTop - Math.max(0, (container.clientHeight - VIRTUAL_ROW_HEIGHT) / 2)
    );
    const distance = Math.abs(centeredTop - viewTop);
    container.scrollTo({
      top: centeredTop,
      behavior: distance <= VIRTUAL_ROW_HEIGHT * 6 ? 'smooth' : 'auto',
    });
    setLeftScrollTop(centeredTop);
  }, []);

  // Random Question Picker (随机一题 — 默认跳过个人简历「项目拷打」母题，聚焦通用技术与场景设计题)
  const handlePickRandomQuestion = useCallback(() => {
    const len = questionSummaries.length;
    if (len === 0) return;

    // 未主动筛选「项目拷打」分类时，默认只在通用技术题与场景设计题中随机抽取
    const candidateIndices: number[] = [];
    for (let i = 0; i < len; i++) {
      const item = questionSummaries[i];
      if (!selectedCategory && item.category === '项目拷打') continue;
      if (item.id !== selectedQuestionId) candidateIndices.push(i);
    }

    let chosenIdx: number;
    if (candidateIndices.length > 0) {
      chosenIdx =
        candidateIndices[Math.floor(Math.random() * candidateIndices.length)];
    } else {
      chosenIdx = Math.floor(Math.random() * len);
      if (len > 1 && questionSummaries[chosenIdx].id === selectedQuestionId) {
        chosenIdx = (chosenIdx + 1) % len;
      }
    }
    const chosen = questionSummaries[chosenIdx];

    // 同步乐观更新中间栏，点击同一帧直接弹出新题题干！
    const cached = detailCacheRef.current.get(chosen.id);
    setSelectedQuestion(cached ?? summaryToOptimisticQuestion(chosen));
    setSelectedQuestionId(chosen.id);

    if (blindMode) {
      setRevealedIds((prev) => {
        if (!prev.has(chosen.id)) return prev;
        const next = new Set(prev);
        next.delete(chosen.id);
        return next;
      });
    }
    scrollLeftIndexIntoView(chosenIdx);
  }, [
    questionSummaries,
    selectedCategory,
    selectedQuestionId,
    blindMode,
    scrollLeftIndexIntoView,
  ]);

  const toggleRevealCurrent = useCallback(() => {
    if (!selectedQuestionId) return;
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(selectedQuestionId)) {
        next.delete(selectedQuestionId);
      } else {
        next.add(selectedQuestionId);
      }
      return next;
    });
  }, [selectedQuestionId]);

  // Global Keyboard Shortcuts (Esc / J / K / R / Space)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxUrl) {
          setLightboxUrl(null);
          return;
        }
        if (previewSource) {
          setPreviewSource(null);
          return;
        }
        if (showAddUrlModal) {
          setShowAddUrlModal(false);
          return;
        }
      }

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (activeTab === 'sources' || lightboxUrl || previewSource || showAddUrlModal) {
        return;
      }

      if (e.key === ' ' && blindMode && selectedQuestion?.item_type === 'question') {
        e.preventDefault();
        toggleRevealCurrent();
      } else if (e.key === 'r' || e.key === 'R') {
        if (!e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          handlePickRandomQuestion();
        }
      } else if (e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        const idx = questionSummaries.findIndex((q) => q.id === selectedQuestionId);
        if (idx >= 0 && idx + 1 < questionSummaries.length) {
          const nextItem = questionSummaries[idx + 1];
          const cached = detailCacheRef.current.get(nextItem.id);
          setSelectedQuestion(cached ?? summaryToOptimisticQuestion(nextItem));
          setSelectedQuestionId(nextItem.id);
          scrollLeftIndexIntoView(idx + 1);
        }
      } else if (e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        const idx = questionSummaries.findIndex((q) => q.id === selectedQuestionId);
        if (idx > 0) {
          const prevItem = questionSummaries[idx - 1];
          const cached = detailCacheRef.current.get(prevItem.id);
          setSelectedQuestion(cached ?? summaryToOptimisticQuestion(prevItem));
          setSelectedQuestionId(prevItem.id);
          scrollLeftIndexIntoView(idx - 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTab,
    blindMode,
    selectedQuestion,
    selectedQuestionId,
    questionSummaries,
    lightboxUrl,
    previewSource,
    showAddUrlModal,
    handlePickRandomQuestion,
    toggleRevealCurrent,
    scrollLeftIndexIntoView,
  ]);

  // Virtual scroll handler for Left Question List
  const handleQuestionListScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setLeftScrollTop(e.currentTarget.scrollTop);
  }, []);

  // Progressive scroll observer for Sources Grid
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

  const totalVirtualHeight = questionSummaries.length * VIRTUAL_ROW_HEIGHT;
  const virtualStartIdx = Math.max(
    0,
    Math.floor(leftScrollTop / VIRTUAL_ROW_HEIGHT) - VIRTUAL_OVERSCAN
  );
  const virtualEndIdx = Math.min(
    questionSummaries.length,
    Math.ceil((leftScrollTop + leftViewportHeight) / VIRTUAL_ROW_HEIGHT) +
      VIRTUAL_OVERSCAN
  );
  const virtualTopOffset = virtualStartIdx * VIRTUAL_ROW_HEIGHT;

  const visibleQuestions = useMemo(
    () => questionSummaries.slice(virtualStartIdx, virtualEndIdx),
    [questionSummaries, virtualStartIdx, virtualEndIdx]
  );

  const handleSelectQuestionFromRow = useCallback((id: number) => {
    const cached = detailCacheRef.current.get(id);
    const sum = summariesMapRef.current.get(id);
    if (cached) {
      setSelectedQuestion(cached);
    } else if (sum) {
      setSelectedQuestion(summaryToOptimisticQuestion(sum));
    }
    setSelectedQuestionId(id);
    setMobileView('detail');
  }, []);

  const handleStepMobileQuestion = useCallback(
    (delta: -1 | 1) => {
      const idx = questionSummaries.findIndex((q) => q.id === selectedQuestionId);
      const nextIdx = idx + delta;
      if (idx < 0 || nextIdx < 0 || nextIdx >= questionSummaries.length) return;
      const item = questionSummaries[nextIdx];
      const cached = detailCacheRef.current.get(item.id);
      setSelectedQuestion(cached ?? summaryToOptimisticQuestion(item));
      setSelectedQuestionId(item.id);
      scrollLeftIndexIntoView(nextIdx);
    },
    [questionSummaries, selectedQuestionId, scrollLeftIndexIntoView]
  );

  const handleLockLogout = useCallback(async () => {
    await logoutSession();
    detailCacheRef.current.clear();
    setStats(null);
    setQuestionSummaries([]);
    setSelectedQuestionId(null);
    setSelectedQuestion(null);
    setSourceSummaries([]);
    setMobileView('list');
    setAuthState('locked');
  }, []);

  const handleToggleTagFromRow = useCallback((tag: string) => {
    setSelectedTag((prev) => (prev === tag ? '' : tag));
  }, []);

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

  const handlePurgeSource = async (src: SourceItem) => {
    const qCnt = src.questions?.length || 0;
    if (
      !window.confirm(
        `确定要清空源作品 ${src.aweme_id} 下提取的 ${qCnt} 条记录，并将其状态重置为「待提取」以便重新分析吗？（已共创答案的真题与星标题会自动受保护保留）`
      )
    ) {
      return;
    }
    setPurgingSource(true);
    try {
      const res = await purgeSourceQuestions(src.aweme_id, {
        reset_pending: true,
        force: false,
      });
      detailCacheRef.current.clear();
      const refreshed = await fetchSourceDetail(src.aweme_id);
      setPreviewSource(refreshed);
      loadSourcesList();
      alert(
        `已清理 ${res.deleted_count} 条记录` +
          (res.protected_ids.length
            ? `（已保护保留 ${res.protected_ids.length} 条已共创/星标题）`
            : '') +
          '，作品已重置为待提取状态！'
      );
    } catch (err: any) {
      alert(err?.message || '清理失败');
    } finally {
      setPurgingSource(false);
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

  const buildReanalyzeKnowledgePrompt = (q: Question) => {
    return `请帮我重新深度分析并重做 #${q.id} 号面试知识点（来源作品 ID: ${
      q.source_aweme_id || '无'
    }，当前标题：「${
      q.question_text
    }」）。请完整读取原视频画面抽帧与语音字幕（或全部原图与长文），把里面的核心机制、对比细节、代码示例更深入透彻地结构化整理出来，并原地覆盖更新到 #${
      q.id
    }（可使用 overwrite_question_id: ${q.id} 或 iskill answer save ${q.id}）！`;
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
              item_type: updated.item_type,
              question_text: updated.question_text,
              status: updated.status,
              is_starred: updated.is_starred,
              has_my_answer: Boolean(updated.my_answer),
              has_author_reference: Boolean(updated.author_reference),
              updated_at: updated.updated_at,
            }
          : item
      )
    );
    refreshStatsOnly().catch(() => {});
  };

  const handleToggleStarSummary = useCallback(
    async (id: number, currentStarred: boolean, e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      const updated = await patchQuestion(id, { is_starred: !currentStarred });
      syncUpdatedQuestionState(updated);
    },
    [selectedQuestionId, refreshStatsOnly]
  );

  const handleStatusChange = async (q: Question, status: QuestionStatus) => {
    const updated = await patchQuestion(q.id, { status });
    syncUpdatedQuestionState(updated);
  };

  const handleConvertItemType = async (q: Question) => {
    const targetType = q.item_type === 'knowledge' ? 'question' : 'knowledge';
    const msg =
      targetType === 'question'
        ? `确定将 #${q.id} 从「面试知识点」转为「面试真题」吗？（原结构化正文将自动移入折叠参考区并重置为待共创讨论状态）`
        : `确定将 #${q.id} 从「面试真题」转为「面试知识点」吗？`;
    if (!window.confirm(msg)) return;

    const updated = await patchQuestion(q.id, {
      item_type: targetType,
      demote_answer_to_reference: targetType === 'question',
      clear_answer: targetType === 'question',
      status: targetType === 'knowledge' ? 'done' : 'todo',
    });
    detailCacheRef.current.set(updated.id, updated);
    loadDirectorySummaries(true);
  };

  const handleDeleteCurrentQuestion = async (q: Question) => {
    if (!window.confirm(`确定要删除 #${q.id}「${q.question_text.slice(0, 40)}」吗？`)) {
      return;
    }
    await deleteQuestionById(q.id);
    detailCacheRef.current.delete(q.id);
    setQuestionSummaries((prev) => {
      const remaining = prev.filter((item) => item.id !== q.id);
      setSelectedQuestionId(remaining.length > 0 ? remaining[0].id : null);
      return remaining;
    });
    refreshStatsOnly().catch(() => {});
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
      refreshStatsOnly().catch(() => {});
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

  const resetAllFilters = () => {
    setSelectedCompany('');
    setSelectedCategory('');
    setSelectedTag('');
    setSelectedSourceId('');
    setSelectedStatus('');
    setStarredOnly(false);
    setSearchQuery('');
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

  const isCurrentRevealed = selectedQuestion
    ? !blindMode || revealedIds.has(selectedQuestion.id)
    : true;

  const hasActiveFilter = Boolean(
    selectedCompany ||
      selectedCategory ||
      selectedTag ||
      selectedSourceId ||
      selectedStatus ||
      starredOnly ||
      searchQuery
  );

  const tabTotalCount =
    activeTab === 'question'
      ? examTotal
      : activeTab === 'knowledge'
      ? knowledgeTotal
      : stats?.questions.total ?? 0;

  const pwaInstallGuideModal = showPwaGuideModal ? (
    <div
      onClick={() => setShowPwaGuideModal(false)}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 rounded-3xl max-w-sm w-full p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              安装 InterviewSkills 到主屏幕
            </h3>
          </div>
          <button
            onClick={() => setShowPwaGuideModal(false)}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/75 border border-slate-200/80 dark:border-white/10">
            <div className="font-semibold text-slate-900 dark:text-white mb-1 flex items-center gap-1.5">
              <Share className="w-3.5 h-3.5 text-indigo-500" />
              iPhone / iPad (Safari 浏览器)
            </div>
            <p>
              点击底部工具栏的 <strong>「分享」</strong> 按钮，向下滑动选择{' '}
              <strong>「添加到主屏幕」</strong>，即可获得全屏原生级刷题体验。
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/75 border border-slate-200/80 dark:border-white/10">
            <div className="font-semibold text-slate-900 dark:text-white mb-1 flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5 text-cyan-500" />
              Android / 桌面 Chrome & Edge
            </div>
            <p>
              点击浏览器地址栏右侧的 <strong>「安装应用」</strong> 图标（或右上角菜单{' '}
              <strong>「添加到主屏幕 / 安装应用」</strong>）即可独立窗口运行。
            </p>
          </div>
        </div>

        <button
          onClick={() => setShowPwaGuideModal(false)}
          className="mt-4 w-full py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 text-white cursor-pointer"
        >
          我知道了
        </button>
      </div>
    </div>
  ) : null;

  if (authState === 'checking') {
    return (
      <div className="h-[100dvh] w-full flex flex-col items-center justify-center gap-3 bg-slate-100 text-slate-600 dark:bg-slate-950 dark:text-slate-300">
        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-600 to-cyan-500 flex items-center justify-center shadow-md shadow-indigo-500/20">
          <Sparkles className="w-5 h-5 text-white" />
        </div>
        <div className="flex items-center gap-2 text-xs">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-500" />
          <span>正在校验访问口令会话...</span>
        </div>
      </div>
    );
  }

  if (authState === 'locked') {
    return (
      <>
        <LockScreen
          theme={theme}
          onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          onUnlocked={() => setAuthState('authenticated')}
          canInstallPwa={!isStandalonePwa}
          onInstallPwa={handleTriggerInstallPwa}
        />
        {pwaInstallGuideModal}
      </>
    );
  }

  return (
    <div className="h-[100dvh] overflow-hidden flex flex-col bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors">
      {isMobileViewport ? (
        <MobileWorkspace
          theme={theme}
          onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          authEnabled={authEnabled}
          onLockLogout={handleLockLogout}
          canInstallPwa={!isStandalonePwa}
          onInstallPwa={handleTriggerInstallPwa}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          mobileView={mobileView}
          setMobileView={setMobileView}
          stats={stats}
          loading={loading}
          onRefresh={() => {
            detailCacheRef.current.clear();
            if (activeTab === 'sources') {
              loadSourcesList();
            } else {
              loadDirectorySummaries(true);
            }
          }}
          blindMode={blindMode}
          setBlindMode={setBlindMode}
          isCurrentRevealed={isCurrentRevealed}
          onToggleRevealCurrent={toggleRevealCurrent}
          capsuleMode={capsuleMode}
          setCapsuleMode={setCapsuleMode}
          selectedCompany={selectedCompany}
          setSelectedCompany={setSelectedCompany}
          selectedCategory={selectedCategory}
          setSelectedCategory={setSelectedCategory}
          selectedTag={selectedTag}
          setSelectedTag={setSelectedTag}
          selectedSourceId={selectedSourceId}
          setSelectedSourceId={setSelectedSourceId}
          selectedStatus={selectedStatus}
          setSelectedStatus={setSelectedStatus}
          starredOnly={starredOnly}
          setStarredOnly={setStarredOnly}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          sortBy={sortBy}
          setSortBy={setSortBy}
          hasActiveFilter={hasActiveFilter}
          onResetAllFilters={resetAllFilters}
          questionSummaries={questionSummaries}
          visibleQuestions={visibleQuestions}
          totalVirtualHeight={totalVirtualHeight}
          virtualTopOffset={virtualTopOffset}
          leftListScrollRef={leftListScrollRef}
          onQuestionListScroll={handleQuestionListScroll}
          renderSummaryRow={(q) => (
            <QuestionSummaryRow
              key={q.id}
              q={q}
              active={q.id === selectedQuestionId}
              selectedTag={selectedTag}
              onSelect={handleSelectQuestionFromRow}
              onToggleTag={handleToggleTagFromRow}
              onToggleStar={handleToggleStarSummary}
            />
          )}
          selectedQuestionId={selectedQuestionId}
          selectedQuestion={selectedQuestion}
          detailLoading={detailLoading}
          hasCachedOrSummaryAnswer={Boolean(
            selectedQuestion &&
              summariesMapRef.current.get(selectedQuestion.id)?.has_my_answer
          )}
          onPickRandom={handlePickRandomQuestion}
          onStepQuestion={handleStepMobileQuestion}
          onToggleStar={handleToggleStarSummary}
          onStatusChange={handleStatusChange}
          onConvertItemType={handleConvertItemType}
          onDeleteQuestion={handleDeleteCurrentQuestion}
          editingAnswer={editingAnswer}
          setEditingAnswer={setEditingAnswer}
          draftAnswer={draftAnswer}
          setDraftAnswer={setDraftAnswer}
          draftNotes={draftNotes}
          setDraftNotes={setDraftNotes}
          savingAnswer={savingAnswer}
          onStartEditAnswer={handleStartEditAnswer}
          onSaveAnswer={handleSaveAnswer}
          copiedId={copiedId}
          onCopyText={copyText}
          buildAgentDiscussPrompt={buildAgentDiscussPrompt}
          buildReanalyzeKnowledgePrompt={buildReanalyzeKnowledgePrompt}
          activeMediaIdx={activeMediaIdx}
          setActiveMediaIdx={setActiveMediaIdx}
          showAuthorRef={showAuthorRef}
          setShowAuthorRef={setShowAuthorRef}
          showSourceDesc={showSourceDesc}
          setShowSourceDesc={setShowSourceDesc}
          onOpenLightbox={(url) => setLightboxUrl(url)}
          onOpenAddUrlModal={() => {
            setAddSourceFeedback(null);
            setShowAddUrlModal(true);
          }}
          onOpenSourcePreview={handleOpenSourcePreview}
          sourceSummaries={sourceSummaries}
          visibleSources={visibleSources}
          visibleSourcesCount={visibleSourcesCount}
          sourceStatusFilter={sourceStatusFilter}
          setSourceStatusFilter={setSourceStatusFilter}
          sourcesScrollRef={sourcesScrollRef}
          sourcesSentinelRef={sourcesSentinelRef}
          getCompanyBadgeClass={getCompanyBadgeClass}
          statusMeta={STATUS_META}
          renderLazyImage={(src, alt, cls) => (
            <ViewportLazyImage src={src} alt={alt} className={cls} />
          )}
        />
      ) : (
        <>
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
                  loadDirectorySummaries(true);
                }
              }}
              className="p-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-slate-300 dark:border-white/10 transition cursor-pointer"
              title="刷新数据"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? 'animate-spin text-indigo-500' : ''}`}
              />
            </button>

            {!isStandalonePwa && (
              <button
                onClick={handleTriggerInstallPwa}
                className="p-1.5 rounded-lg bg-white hover:bg-indigo-50 text-indigo-600 border border-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-indigo-300 dark:border-white/10 transition cursor-pointer"
                title="安装为独立桌面 / 手机 PWA 应用"
              >
                <Download className="w-4 h-4" />
              </button>
            )}

            {authEnabled && (
              <button
                onClick={handleLockLogout}
                className="p-1.5 rounded-lg bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200 dark:bg-slate-900 dark:hover:bg-rose-500/15 dark:text-slate-300 dark:hover:text-rose-300 dark:border-white/10 transition cursor-pointer"
                title="锁定平台并退出登录"
              >
                <Lock className="w-4 h-4" />
              </button>
            )}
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

              {/* Collapsible Card 2: Dual-Mode Capsule Wall (Companies/Domains <-> High-Frequency Tags!) */}
              <div className="lg:col-span-8 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 shadow-xs overflow-hidden">
                <div
                  onClick={() => setCollapseCapsules(!collapseCapsules)}
                  className="px-3.5 py-1.5 flex items-center justify-between gap-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-white/[0.02] select-none flex-wrap"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Switcher between Primary (Company / Category) and High-Frequency Agent Tags */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-950/90 border border-slate-200 dark:border-white/10"
                    >
                      <button
                        onClick={() => {
                          setCapsuleMode('primary');
                          setCollapseCapsules(false);
                        }}
                        className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium transition cursor-pointer ${
                          capsuleMode === 'primary'
                            ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-800 dark:text-white'
                            : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                        }`}
                      >
                        <Building2 className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
                        <span>{activeTab === 'knowledge' ? '技术领域' : '面试公司'}</span>
                      </button>
                      <button
                        onClick={() => {
                          setCapsuleMode('tags');
                          setCollapseCapsules(false);
                        }}
                        className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium transition cursor-pointer ${
                          capsuleMode === 'tags'
                            ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-800 dark:text-white'
                            : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                        }`}
                      >
                        <Flame className="w-3 h-3 text-orange-500 dark:text-orange-400" />
                        <span>高频考点词条 ({stats?.hot_tags?.length ?? 0})</span>
                      </button>
                    </div>

                    {/* Active Filter Chips */}
                    {selectedCompany && (
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedCompany('');
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-500/30 hover:opacity-80"
                      >
                        公司: {selectedCompany}
                        <X className="w-2.5 h-2.5" />
                      </span>
                    )}
                    {selectedTag && (
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTag('');
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-orange-50 text-orange-700 border border-orange-200 dark:bg-orange-500/20 dark:text-orange-300 dark:border-orange-500/30 hover:opacity-80"
                      >
                        <Hash className="w-2.5 h-2.5" />
                        考点: {selectedTag}
                        <X className="w-2.5 h-2.5" />
                      </span>
                    )}
                    {selectedSourceId && (
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedSourceId('');
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-cyan-50 text-cyan-700 border border-cyan-200 dark:bg-cyan-500/20 dark:text-cyan-300 dark:border-cyan-500/30 hover:opacity-80"
                      >
                        仅看同帖套题 ({selectedSourceId.slice(-6)})
                        <X className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {hasActiveFilter && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          resetAllFilters();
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
                    {capsuleMode === 'tags' ? (
                      <div className="flex flex-wrap gap-1.5 max-h-16 overflow-y-auto pr-1">
                        <button
                          onClick={() => setSelectedTag('')}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                            selectedTag === ''
                              ? 'bg-orange-600 text-white border-orange-600 shadow-xs'
                              : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200/70 dark:bg-slate-800/70 dark:text-slate-300 dark:border-white/10 dark:hover:bg-slate-800'
                          }`}
                        >
                          全部词条
                        </button>
                        {(stats?.hot_tags || []).map((tg, idx) => {
                          const active = selectedTag === tg.name;
                          const isTopHot = idx < 8;
                          return (
                            <button
                              key={tg.name}
                              onClick={() => setSelectedTag(active ? '' : tg.name)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                                active
                                  ? 'ring-2 ring-orange-500 bg-orange-50 text-orange-800 border-orange-400 dark:bg-orange-500/25 dark:text-orange-200 dark:border-orange-400'
                                  : isTopHot
                                  ? 'bg-orange-50/70 text-orange-800 border-orange-200/80 hover:bg-orange-100/70 dark:bg-orange-500/10 dark:text-orange-300 dark:border-orange-500/25 dark:hover:bg-orange-500/20'
                                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 dark:bg-slate-800/75 dark:text-slate-200 dark:border-white/10 dark:hover:bg-slate-800'
                              }`}
                            >
                              <Hash className="w-3 h-3 opacity-65" />
                              <span>{tg.name}</span>
                              <span className="opacity-70 font-normal">({tg.count})</span>
                            </button>
                          );
                        })}
                        {(stats?.hot_tags || []).length === 0 && (
                          <span className="text-xs text-slate-400 py-1">
                            当前筛选范围内暂无出现 2 次以上的高频词条
                          </span>
                        )}
                      </div>
                    ) : activeTab === 'knowledge' ? (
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
                              {cat.name}{' '}
                              <span className="opacity-70 font-normal">({cat.count})</span>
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
                          全部公司 ({tabTotalCount})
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

            {/* Collapsible Card 3: Search, Random Pick, Blind Recall Mode & Sort Toolbar */}
            <div className="rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 shadow-xs overflow-hidden">
              {collapseToolbar ? (
                <div
                  onClick={() => setCollapseToolbar(false)}
                  className="px-3.5 py-1.5 flex items-center justify-between cursor-pointer hover:bg-slate-50 dark:hover:bg-white/[0.02] select-none"
                >
                  <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <Search className="w-3.5 h-3.5 text-slate-400" />
                    <span>搜索、二刷盲测与随机抽题工具栏（已折叠）</span>
                    {blindMode && (
                      <span className="px-2 py-0.2 rounded bg-purple-50 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300">
                        盲测开启中
                      </span>
                    )}
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </div>
              ) : (
                <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
                    <div className="relative flex-1 max-w-sm min-w-[190px]">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={
                          activeTab === 'knowledge'
                            ? '搜索知识点标题、概念或正文关键词...'
                            : '搜索面试题干、考点标签（如 MCP / RAG / MVCC）...'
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

                    {/* Random Pick Button (随机一题) */}
                    <button
                      onClick={handlePickRandomQuestion}
                      disabled={questionSummaries.length === 0}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/15 dark:hover:bg-indigo-500/25 dark:text-indigo-300 dark:border-indigo-500/30 disabled:opacity-40 transition cursor-pointer"
                      title="在当前筛选结果中随机抽取一道题（快捷键 R）"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      <span>随机一题</span>
                    </button>

                    {/* Blind Recall Mode Switch (二刷盲测) */}
                    {activeTab !== 'knowledge' && (
                      <button
                        onClick={() => setBlindMode(!blindMode)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                          blindMode
                            ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:text-slate-900 dark:bg-slate-950/80 dark:text-slate-300 dark:border-white/10 dark:hover:bg-slate-800'
                        }`}
                        title="开启后默认遮罩隐藏已攻克真题的答案与原帖参考，先默背再按空格键揭晓自评"
                      >
                        {blindMode ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                        <span>二刷盲测{blindMode ? ': 开启' : ''}</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {activeTab !== 'knowledge' && (
                      <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-slate-950/80 p-0.5 rounded-lg border border-slate-200 dark:border-white/10">
                        {[
                          { key: '', label: '全部', icon: null },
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
                              className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs transition cursor-pointer ${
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
                      title="折叠此工具条"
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
                <span className="text-[11px] text-slate-400" title="支持 J/K 上下切题，R 随机一题">
                  J/K 切题 · R 随机
                </span>
              </div>

              <div
                ref={leftListScrollRef}
                onScroll={handleQuestionListScroll}
                className="flex-1 min-h-0 overflow-y-auto"
              >
                {questionSummaries.length === 0 ? (
                  <div className="p-10 text-center text-slate-400 text-xs">
                    {loading ? '正在加载目录索引...' : '当前筛选条件下暂无匹配记录'}
                  </div>
                ) : (
                  <div
                    style={{ height: totalVirtualHeight }}
                    className="relative w-full"
                  >
                    <div
                      style={{ transform: `translateY(${virtualTopOffset}px)` }}
                      className="w-full"
                    >
                      {visibleQuestions.map((q) => (
                        <QuestionSummaryRow
                          key={q.id}
                          q={q}
                          active={q.id === selectedQuestionId}
                          selectedTag={selectedTag}
                          onSelect={handleSelectQuestionFromRow}
                          onToggleTag={handleToggleTagFromRow}
                          onToggleStar={handleToggleStarSummary}
                        />
                      ))}
                    </div>
                  </div>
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

            {/* ------ PANE 2: CENTER SINGLE-ITEM DETAIL CARD ------ */}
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
                  <div className="shrink-0 px-4 py-2.5 border-b border-slate-200/80 dark:border-white/10 bg-slate-50/60 dark:bg-slate-900/95 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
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

                    <div className="flex items-center gap-1.5">
                      {!isKnowledgeCard && selectedQuestion.source_aweme_id && (
                        <button
                          onClick={() =>
                            setSelectedSourceId((prev) =>
                              prev === selectedQuestion.source_aweme_id
                                ? ''
                                : selectedQuestion.source_aweme_id || ''
                            )
                          }
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] border transition cursor-pointer ${
                            selectedSourceId === selectedQuestion.source_aweme_id
                              ? 'bg-cyan-600 text-white border-cyan-600'
                              : 'bg-white hover:bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-800 dark:text-slate-300 dark:border-white/10'
                          }`}
                          title="在左侧仅筛选出同一篇面经/视频拆出的整套题目"
                        >
                          <Layers className="w-3 h-3" />
                          <span>
                            {selectedSourceId === selectedQuestion.source_aweme_id
                              ? '退出同帖套题'
                              : '同帖套题'}
                          </span>
                        </button>
                      )}

                      {!isKnowledgeCard && (
                        <select
                          value={selectedQuestion.status}
                          onChange={(e) =>
                            handleStatusChange(
                              selectedQuestion,
                              e.target.value as QuestionStatus
                            )
                          }
                          className={`px-2 py-1 rounded-lg text-xs font-medium border focus:outline-none cursor-pointer ${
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
                        onClick={() => handleConvertItemType(selectedQuestion)}
                        className="p-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-500 hover:text-indigo-600 border border-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-800 dark:text-slate-400 dark:hover:text-indigo-300 dark:border-white/10 cursor-pointer"
                        title={
                          isKnowledgeCard
                            ? '纠错：将此条目转为「面试真题」'
                            : '纠错：将此条目转为「面试知识点」'
                        }
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => handleDeleteCurrentQuestion(selectedQuestion)}
                        className="p-1.5 rounded-lg bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200 dark:bg-slate-800/80 dark:hover:bg-rose-500/15 dark:hover:text-rose-300 dark:border-white/10 cursor-pointer"
                        title="删除此条目"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>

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
                          className={`w-3.5 h-3.5 ${
                            selectedQuestion.is_starred
                              ? 'fill-amber-400 text-amber-500'
                              : 'text-slate-400'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Independent Scrollable Body inside Center Card */}
                  <div
                    ref={centerBodyScrollRef}
                    className="flex-1 min-h-0 overflow-y-auto p-5 flex flex-col gap-4"
                  >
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
                          {selectedQuestion.knowledge_tags.map((tag) => {
                            const tagActive = selectedTag === tag;
                            return (
                              <span
                                key={tag}
                                onClick={() =>
                                  setSelectedTag((prev) => (prev === tag ? '' : tag))
                                }
                                title="点击筛选包含此考点词条的全部题目"
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs border transition cursor-pointer ${
                                  tagActive
                                    ? 'bg-orange-50 text-orange-800 border-orange-300 dark:bg-orange-500/20 dark:text-orange-200 dark:border-orange-400 font-medium'
                                    : 'bg-slate-100 text-slate-700 border-slate-200/80 hover:border-orange-400 dark:bg-slate-800/90 dark:text-slate-300 dark:border-white/5 dark:hover:border-orange-500/40'
                                }`}
                              >
                                <Tag className="w-3 h-3 text-orange-500 dark:text-orange-400" />
                                {tag}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {isKnowledgeCard ? (
                      /* ====== BRANCH A: STRUCTURED KNOWLEDGE DIRECT READER ====== */
                      <div className="rounded-xl border border-violet-200 dark:border-violet-500/25 bg-slate-50/60 dark:bg-slate-950/70 p-4">
                        <div className="flex items-center justify-between gap-2 flex-wrap mb-3 pb-2.5 border-b border-slate-200/80 dark:border-white/10">
                          <div className="flex items-center gap-2">
                            <BookOpen className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                            <span className="text-sm font-semibold text-slate-900 dark:text-white">
                              结构化知识笔记（多模态完整提炼）
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() =>
                                copyText(
                                  `reanalyze-${selectedQuestion.id}`,
                                  buildReanalyzeKnowledgePrompt(selectedQuestion)
                                )
                              }
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-violet-50 hover:bg-violet-100 text-violet-700 border border-violet-200 dark:bg-violet-500/15 dark:hover:bg-violet-500/25 dark:text-violet-300 dark:border-violet-500/30 transition cursor-pointer"
                              title="复制指令让 Agent 重新深度观看原视频/图文并原地覆盖更新此知识点笔记"
                            >
                              {copiedId === `reanalyze-${selectedQuestion.id}` ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  已复制重做指令
                                </>
                              ) : (
                                <>
                                  <RefreshCw className="w-3 h-3" />
                                  复制重做分析指令
                                </>
                              )}
                            </button>
                            {!editingAnswer && (
                              <button
                                onClick={() => handleStartEditAnswer(selectedQuestion)}
                                className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-white/10 transition cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                编辑笔记
                              </button>
                            )}
                          </div>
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
                        ) : detailLoading && !knowledgeBody ? (
                          <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-400">
                            <Loader2 className="w-4 h-4 animate-spin text-violet-500" />
                            <span>正在加载结构化知识正文...</span>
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
                      /* ====== BRANCH B: EXAM QUESTION CO-CREATION + BLIND RECALL ====== */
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
                              {blindMode && selectedQuestion.my_answer && (
                                <button
                                  onClick={toggleRevealCurrent}
                                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30 cursor-pointer"
                                >
                                  {isCurrentRevealed ? (
                                    <>
                                      <EyeOff className="w-3.5 h-3.5" />
                                      重新遮住
                                    </>
                                  ) : (
                                    <>
                                      <Eye className="w-3.5 h-3.5" />
                                      揭晓答案
                                    </>
                                  )}
                                </button>
                              )}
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
                              {!editingAnswer && isCurrentRevealed && (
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
                                  placeholder="与 Agent 讨论后可直接由 Agent 通过 CLI 写入（切回网页自动刷新），也可在此手动编辑..."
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
                          ) : blindMode && !isCurrentRevealed ? (
                            /* ------ BLIND RECALL SHIELD ------ */
                            <div
                              onClick={toggleRevealCurrent}
                              className="rounded-xl border border-purple-300/80 dark:border-purple-500/35 bg-gradient-to-br from-purple-50/90 to-indigo-50/60 dark:from-purple-950/35 dark:to-slate-900/80 p-6 text-center cursor-pointer hover:border-purple-400 transition select-none"
                            >
                              <EyeOff className="w-7 h-7 text-purple-600 dark:text-purple-400 mx-auto mb-2.5" />
                              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                                二刷盲测遮罩中 — 请先独立思考或口述作答框架
                              </p>
                              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-md mx-auto leading-relaxed">
                                {selectedQuestion.my_answer
                                  ? '本题已有你的共创答案。先在脑海中过完核心要点与边界追问，再点击此处或按空格键（Space）揭晓核对。'
                                  : '本题尚未录入共创答案。先独立组织思路，点击揭晓原帖参考或复制讨论指令与 Agent 过招！'}
                              </p>
                              <div className="mt-4 flex items-center justify-center gap-2.5">
                                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-purple-600 text-white shadow-xs">
                                  <Eye className="w-3.5 h-3.5" />
                                  揭晓核对 (Space)
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handlePickRandomQuestion();
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 hover:bg-slate-50 cursor-pointer"
                                >
                                  <Shuffle className="w-3.5 h-3.5" />
                                  换一道随机题 (R)
                                </button>
                              </div>
                            </div>
                          ) : selectedQuestion.my_answer ? (
                            <div className="space-y-3">
                              {/* Quick Self-Grading Bar in Blind Mode */}
                              {blindMode && (
                                <div className="rounded-lg bg-purple-50/90 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-500/25 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-xs font-medium text-purple-800 dark:text-purple-200">
                                    盲测自评：刚才默背得怎么样？
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      onClick={() =>
                                        handleStatusChange(selectedQuestion, 'done')
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                                    >
                                      <CheckCircle2 className="w-3 h-3" />
                                      熟练掌握
                                    </button>
                                    <button
                                      onClick={() =>
                                        handleStatusChange(selectedQuestion, 'review')
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer"
                                    >
                                      <RotateCw className="w-3 h-3" />
                                      卡壳待二刷
                                    </button>
                                    <button
                                      onClick={handlePickRandomQuestion}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 cursor-pointer"
                                    >
                                      <Shuffle className="w-3 h-3" />
                                      随机下一题
                                    </button>
                                  </div>
                                </div>
                              )}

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
                          ) : detailLoading &&
                            !selectedQuestion.my_answer &&
                            summariesMapRef.current.get(selectedQuestion.id)?.has_my_answer ? (
                            <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-400">
                              <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
                              <span>正在加载你的共创笔记...</span>
                            </div>
                          ) : (
                            <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/15 bg-white/80 dark:bg-slate-900/50 p-5 text-center">
                              <MessageSquarePlus className="w-6 h-6 text-indigo-500 dark:text-indigo-400/80 mx-auto mb-2" />
                              <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                                本真题处于「留白待共创」状态（Agent 提取时严禁代写答案）
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto leading-relaxed">
                                先独立思考回答结构，再点击右上角「复制与 Agent 讨论指令」与 Agent 推敲高分答法，Agent 落库后切回此页面即可自动展示。
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Blogger Original Reference (Hidden while blind shield is unrevealed) */}
                        {(!blindMode || isCurrentRevealed) && (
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
                        )}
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
                <div className="flex items-center gap-2 shrink-0">
                  {selectedQuestion?.source_aweme_id && (
                    <button
                      onClick={() =>
                        handleOpenSourcePreview(selectedQuestion.source_aweme_id!)
                      }
                      className="text-[11px] text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300 cursor-pointer"
                      title="管理该源作品（查看全部拆出题目或清空重提）"
                    >
                      源管理
                    </button>
                  )}
                  {selectedQuestion?.source_url && (
                    <a
                      href={selectedQuestion.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-500 dark:text-indigo-300 dark:hover:text-indigo-200"
                    >
                      抖音原帖
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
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
                            title="全屏放大查看清晰原图 (Esc 关闭)"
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
                    ) : detailLoading ? (
                      <div className="rounded-xl bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200 dark:border-white/10 min-h-[260px] flex items-center justify-center gap-2 text-xs text-slate-400 animate-pulse">
                        <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
                        <span>正在加载原帖图文/视频...</span>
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
        /* ====== TAB: SYNCED DOUYIN COLLECTION SOURCES ARCHIVE ====== */
        <main className="flex-1 min-h-0 max-w-[1920px] w-full mx-auto px-4 py-3 flex flex-col gap-3">
          <div className="shrink-0 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                抖音收藏源本地永久归档库（共 {sourceSummaries.length} 条 · 可视范围渐进懒加载）
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                点击任意卡片可查看其拆出的所有题目、清空不准的题目并重置为待提取状态。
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
        </>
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

      {/* Source Item Modal Preview & Extracted Questions Management */}
      {previewSource && (
        <div
          onClick={() => setPreviewSource(null)}
          className="fixed inset-0 z-40 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 rounded-2xl max-w-5xl w-full max-h-[88vh] overflow-hidden flex flex-col shadow-2xl"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  @{previewSource.author_name}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  · {(previewSource.published_at || '').slice(0, 10)} · ID:{' '}
                  {previewSource.aweme_id}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() =>
                    copyText(
                      `reextract-src-${previewSource.aweme_id}`,
                      `请重新使用多模态精读抖音源作品 ${previewSource.aweme_id} 的全部媒体文件与正文：若是面试题单请重新准确拆题（可使用 replace_sources: ["${previewSource.aweme_id}"] 覆盖未答旧题），若是知识点视频/图文请深度结构化整理知识正文！`
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30 cursor-pointer"
                >
                  {copiedId === `reextract-src-${previewSource.aweme_id}` ? (
                    <>
                      <Check className="w-3 h-3" />
                      已复制重提指令
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      复制重提指令
                    </>
                  )}
                </button>

                {(previewSource.questions?.length || 0) > 0 && (
                  <>
                    <button
                      onClick={() => {
                        const firstType = previewSource.questions?.[0]?.item_type;
                        resetAllFilters();
                        setSelectedSourceId(previewSource.aweme_id);
                        setActiveTab(firstType === 'knowledge' ? 'knowledge' : 'all');
                        setPreviewSource(null);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <Layers className="w-3 h-3" />
                      在题库中查看 ({previewSource.questions?.length})
                    </button>

                    <button
                      onClick={() => handlePurgeSource(previewSource)}
                      disabled={purgingSource}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      {purgingSource ? '清理中...' : '清空此源题目并重置'}
                    </button>
                  </>
                )}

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

            <div className="p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-5">
              <div className="md:col-span-5 bg-slate-950 rounded-xl border border-slate-200 dark:border-white/10 p-3 flex flex-col items-center justify-center min-h-[300px] relative">
                {previewSource.media_files[previewSourceImgIdx]?.endsWith('.mp4') ? (
                  <video
                    src={`/media/${previewSource.media_files[previewSourceImgIdx]}`}
                    controls
                    preload="metadata"
                    className="max-h-[420px] w-full object-contain"
                  />
                ) : previewSource.media_files[previewSourceImgIdx] ? (
                  <img
                    src={`/media/${previewSource.media_files[previewSourceImgIdx]}`}
                    alt="preview"
                    decoding="async"
                    className="max-h-[420px] object-contain"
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

              <div className="md:col-span-7 flex flex-col gap-3 text-xs text-slate-700 dark:text-slate-300">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white text-sm mb-1.5">
                    原帖简介与长文正文
                  </div>
                  <div className="whitespace-pre-wrap leading-relaxed bg-slate-50 dark:bg-slate-950/70 p-3 rounded-xl border border-slate-200 dark:border-white/10 max-h-[180px] overflow-y-auto">
                    {previewSource.desc_text || '（无文字描述）'}
                  </div>
                </div>

                <div>
                  <div className="font-semibold text-slate-900 dark:text-white text-sm mb-1.5">
                    从此作品拆出的记录（共 {previewSource.questions?.length || 0} 条）
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-white/10 divide-y divide-slate-100 dark:divide-white/5 max-h-[220px] overflow-y-auto bg-slate-50/50 dark:bg-slate-950/50">
                    {(previewSource.questions || []).length === 0 ? (
                      <div className="p-4 text-center text-slate-400">
                        当前无提取记录（状态：{previewSource.extract_status}）
                      </div>
                    ) : (
                      (previewSource.questions || []).map((q) => (
                        <div
                          key={q.id}
                          onClick={() => {
                            resetAllFilters();
                            setActiveTab(
                              q.item_type === 'knowledge' ? 'knowledge' : 'question'
                            );
                            setSelectedQuestionId(q.id);
                            setMobileView('detail');
                            setPreviewSource(null);
                          }}
                          className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-slate-100 dark:hover:bg-slate-800/50 cursor-pointer"
                        >
                          <div className="truncate">
                            <span className="font-mono text-indigo-600 dark:text-indigo-300 mr-1.5">
                              #{q.id}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-800 mr-1.5">
                              {q.item_type === 'knowledge' ? '知识点' : '真题'}
                            </span>
                            <span>{q.question_text}</span>
                          </div>
                          <span className="shrink-0 text-[11px] text-slate-400">
                            {q.category}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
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
            className="max-w-full max-h-[94dvh] object-contain rounded-lg shadow-2xl"
          />
          <button
            onClick={() => setLightboxUrl(null)}
            className="fixed top-5 right-5 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
      )}

      {pwaInstallGuideModal}
    </div>
  );
}
