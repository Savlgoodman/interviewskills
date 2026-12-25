import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowLeft,
  ArrowRightLeft,
  BookMarked,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Film,
  Flame,
  Image as ImageIcon,
  Layers,
  Loader2,
  Lock,
  Maximize2,
  MessageSquare,
  MessageSquarePlus,
  Moon,
  MoreHorizontal,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  Tag,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import type {
  DashboardStats,
  Question,
  QuestionStatus,
  QuestionSummary,
  SourceSummary,
} from './types';

export interface MobileWorkspaceProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  authEnabled: boolean;
  onLockLogout: () => void;
  canInstallPwa: boolean;
  onInstallPwa: () => void;

  activeTab: 'all' | 'question' | 'knowledge' | 'sources';
  setActiveTab: (tab: 'all' | 'question' | 'knowledge' | 'sources') => void;
  mobileView: 'list' | 'detail';
  setMobileView: (v: 'list' | 'detail') => void;

  stats: DashboardStats | null;
  loading: boolean;
  onRefresh: () => void;

  blindMode: boolean;
  setBlindMode: (v: boolean) => void;
  isCurrentRevealed: boolean;
  onToggleRevealCurrent: () => void;

  capsuleMode: 'primary' | 'tags';
  setCapsuleMode: (m: 'primary' | 'tags') => void;
  selectedCompany: string;
  setSelectedCompany: (c: string) => void;
  selectedCategory: string;
  setSelectedCategory: (c: string) => void;
  selectedTag: string;
  setSelectedTag: (t: string) => void;
  selectedSourceId: string;
  setSelectedSourceId: (s: string) => void;
  selectedStatus: string;
  setSelectedStatus: (s: string) => void;
  starredOnly: boolean;
  setStarredOnly: (v: boolean) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  sortBy: string;
  setSortBy: (s: string) => void;
  hasActiveFilter: boolean;
  onResetAllFilters: () => void;

  // Virtualized Question List
  questionSummaries: QuestionSummary[];
  visibleQuestions: QuestionSummary[];
  totalVirtualHeight: number;
  virtualTopOffset: number;
  leftListScrollRef: React.RefObject<HTMLDivElement | null>;
  onQuestionListScroll: (e: React.UIEvent<HTMLDivElement>) => void;
  renderSummaryRow: (q: QuestionSummary) => React.ReactNode;

  // Selected Question Detail
  selectedQuestionId: number | null;
  selectedQuestion: Question | null;
  detailLoading: boolean;
  hasCachedOrSummaryAnswer: boolean;
  onPickRandom: () => void;
  onStepQuestion: (delta: -1 | 1) => void;
  onToggleStar: (id: number, currentStarred: boolean, e?: React.MouseEvent) => void;
  onStatusChange: (q: Question, status: QuestionStatus) => void;
  onConvertItemType: (q: Question) => void;
  onDeleteQuestion: (q: Question) => void;

  // Inline Answer Editor
  editingAnswer: boolean;
  setEditingAnswer: (v: boolean) => void;
  draftAnswer: string;
  setDraftAnswer: (v: string) => void;
  draftNotes: string;
  setDraftNotes: (v: string) => void;
  savingAnswer: boolean;
  onStartEditAnswer: (q: Question) => void;
  onSaveAnswer: () => void;

  // Prompts & Clipboard
  copiedId: string | null;
  onCopyText: (key: string, text: string) => void;
  buildAgentDiscussPrompt: (q: Question) => string;
  buildReanalyzeKnowledgePrompt: (q: Question) => string;

  // Media & Source
  activeMediaIdx: number;
  setActiveMediaIdx: React.Dispatch<React.SetStateAction<number>>;
  showAuthorRef: boolean;
  setShowAuthorRef: (v: boolean) => void;
  showSourceDesc: boolean;
  setShowSourceDesc: (v: boolean) => void;
  onOpenLightbox: (url: string) => void;
  onOpenAddUrlModal: () => void;
  onOpenSourcePreview: (awemeId: string) => void;

  // Sources Tab
  sourceSummaries: SourceSummary[];
  visibleSources: SourceSummary[];
  visibleSourcesCount: number;
  sourceStatusFilter: string;
  setSourceStatusFilter: (s: string) => void;
  sourcesScrollRef: React.RefObject<HTMLDivElement | null>;
  sourcesSentinelRef: React.RefObject<HTMLDivElement | null>;

  // Helpers
  getCompanyBadgeClass: (company: string) => string;
  statusMeta: Record<QuestionStatus, { label: string; badge: string; dot: string }>;
  renderLazyImage: (src: string, alt: string, className?: string) => React.ReactNode;
}

export default function MobileWorkspace(props: MobileWorkspaceProps) {
  const {
    theme,
    onToggleTheme,
    authEnabled,
    onLockLogout,
    canInstallPwa,
    onInstallPwa,
    activeTab,
    setActiveTab,
    mobileView,
    setMobileView,
    stats,
    loading,
    onRefresh,
    blindMode,
    setBlindMode,
    isCurrentRevealed,
    onToggleRevealCurrent,
    capsuleMode,
    setCapsuleMode,
    selectedCompany,
    setSelectedCompany,
    selectedCategory,
    setSelectedCategory,
    selectedTag,
    setSelectedTag,
    selectedSourceId,
    setSelectedSourceId,
    selectedStatus,
    setSelectedStatus,
    starredOnly,
    setStarredOnly,
    searchQuery,
    setSearchQuery,
    sortBy,
    setSortBy,
    hasActiveFilter,
    onResetAllFilters,
    questionSummaries,
    visibleQuestions,
    totalVirtualHeight,
    virtualTopOffset,
    leftListScrollRef,
    onQuestionListScroll,
    renderSummaryRow,
    selectedQuestionId,
    selectedQuestion,
    detailLoading,
    hasCachedOrSummaryAnswer,
    onPickRandom,
    onStepQuestion,
    onToggleStar,
    onStatusChange,
    onConvertItemType,
    onDeleteQuestion,
    editingAnswer,
    setEditingAnswer,
    draftAnswer,
    setDraftAnswer,
    draftNotes,
    setDraftNotes,
    savingAnswer,
    onStartEditAnswer,
    onSaveAnswer,
    copiedId,
    onCopyText,
    buildAgentDiscussPrompt,
    buildReanalyzeKnowledgePrompt,
    activeMediaIdx,
    setActiveMediaIdx,
    showAuthorRef,
    setShowAuthorRef,
    showSourceDesc,
    setShowSourceDesc,
    onOpenLightbox,
    onOpenAddUrlModal,
    onOpenSourcePreview,
    sourceSummaries,
    visibleSources,
    visibleSourcesCount,
    sourceStatusFilter,
    setSourceStatusFilter,
    sourcesScrollRef,
    sourcesSentinelRef,
    getCompanyBadgeClass,
    statusMeta,
    renderLazyImage,
  } = props;

  const [detailSubTab, setDetailSubTab] = useState<'content' | 'media'>('content');
  const [showFilterSheet, setShowFilterSheet] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [pendingRandomOpen, setPendingRandomOpen] = useState(false);

  React.useEffect(() => {
    if (
      pendingRandomOpen &&
      activeTab !== 'sources' &&
      !loading &&
      questionSummaries.length > 0
    ) {
      setPendingRandomOpen(false);
      onPickRandom();
      setDetailSubTab('content');
      setMobileView('detail');
    }
  }, [
    pendingRandomOpen,
    activeTab,
    loading,
    questionSummaries.length,
    onPickRandom,
    setMobileView,
  ]);

  const examTotal = stats?.questions.question_type_count ?? 0;
  const knowledgeTotal = stats?.questions.knowledge_type_count ?? 0;
  const doneExam = stats?.questions.done ?? 0;
  const masteryPct = examTotal > 0 ? Math.round((doneExam / examTotal) * 100) : 0;

  const activeFilterCount = [
    selectedCompany,
    selectedCategory,
    selectedTag,
    selectedSourceId,
    selectedStatus,
    starredOnly ? '1' : '',
  ].filter(Boolean).length;

  const currentIdxInList = questionSummaries.findIndex(
    (q) => q.id === selectedQuestionId
  );

  const mediaFiles = selectedQuestion?.source_media_files || [];
  const currentMediaRel = mediaFiles[activeMediaIdx] || null;
  const currentMediaUrl = currentMediaRel ? `/media/${currentMediaRel}` : null;
  const isCurrentVideo = currentMediaRel?.toLowerCase().endsWith('.mp4');
  const posterRel = mediaFiles.find((f) => !f.toLowerCase().endsWith('.mp4'));
  const posterUrl = posterRel ? `/media/${posterRel}` : undefined;

  const isKnowledgeCard = selectedQuestion?.item_type === 'knowledge';
  const knowledgeBody =
    selectedQuestion?.my_answer || selectedQuestion?.author_reference || '';

  const showDetailScreen = activeTab !== 'sources' && mobileView === 'detail' && selectedQuestion;

  return (
    <div className="h-[100dvh] w-full overflow-hidden flex flex-col bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors">
      {/* ================================================================= */}
      {/* CASE 1: IMMERSIVE FULLSCREEN QUESTION / KNOWLEDGE DETAIL VIEW     */}
      {/* ================================================================= */}
      {showDetailScreen && selectedQuestion ? (
        <>
          {/* Sticky Top Navigation Bar */}
          <header className="shrink-0 z-30 pt-safe bg-white/92 dark:bg-slate-950/90 backdrop-blur-xl border-b border-slate-200/85 dark:border-white/10">
            <div className="px-3 h-12 flex items-center justify-between gap-2">
              <button
                onClick={() => {
                  setShowMoreMenu(false);
                  setDetailSubTab('content');
                  setMobileView('list');
                }}
                className="inline-flex items-center gap-1 px-2 py-1.5 -ml-1 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
              >
                <ArrowLeft className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>列表</span>
                {currentIdxInList >= 0 && (
                  <span className="text-[11px] font-normal text-slate-400 ml-0.5">
                    {currentIdxInList + 1}/{questionSummaries.length}
                  </span>
                )}
              </button>

              <div className="flex items-center gap-1.5">
                {!isKnowledgeCard && (
                  <button
                    onClick={() => setBlindMode(!blindMode)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border ${
                      blindMode
                        ? 'bg-purple-600 text-white border-purple-600'
                        : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:border-white/10'
                    }`}
                  >
                    {blindMode ? (
                      <EyeOff className="w-3 h-3" />
                    ) : (
                      <Eye className="w-3 h-3" />
                    )}
                    <span>盲测</span>
                  </button>
                )}

                {!isKnowledgeCard && (
                  <select
                    value={selectedQuestion.status}
                    onChange={(e) =>
                      onStatusChange(
                        selectedQuestion,
                        e.target.value as QuestionStatus
                      )
                    }
                    className={`px-2 py-1 rounded-lg text-[11px] font-medium border focus:outline-none ${
                      statusMeta[selectedQuestion.status].badge
                    }`}
                  >
                    <option value="todo" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                      待讨论
                    </option>
                    <option value="discussing" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                      讨论中
                    </option>
                    <option value="done" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                      已攻克
                    </option>
                    <option value="review" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                      待二刷
                    </option>
                  </select>
                )}

                <button
                  onClick={() =>
                    onToggleStar(selectedQuestion.id, selectedQuestion.is_starred)
                  }
                  className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10"
                >
                  <Star
                    className={`w-4 h-4 ${
                      selectedQuestion.is_starred
                        ? 'fill-amber-400 text-amber-500'
                        : 'text-slate-400'
                    }`}
                  />
                </button>

                <div className="relative">
                  <button
                    onClick={() => setShowMoreMenu((v) => !v)}
                    className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>

                  {showMoreMenu && (
                    <>
                      <div
                        onClick={() => setShowMoreMenu(false)}
                        className="fixed inset-0 z-40"
                      />
                      <div className="absolute right-0 mt-1.5 w-44 z-50 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 shadow-xl py-1.5 text-xs">
                        {!isKnowledgeCard && selectedQuestion.source_aweme_id && (
                          <button
                            onClick={() => {
                              setShowMoreMenu(false);
                              const next =
                                selectedSourceId === selectedQuestion.source_aweme_id
                                  ? ''
                                  : selectedQuestion.source_aweme_id || '';
                              setSelectedSourceId(next);
                              setMobileView('list');
                            }}
                            className="w-full px-3.5 py-2.5 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <Layers className="w-3.5 h-3.5 text-cyan-500" />
                            <span>
                              {selectedSourceId === selectedQuestion.source_aweme_id
                                ? '退出同帖套题'
                                : '查看同帖整套题'}
                            </span>
                          </button>
                        )}

                        {selectedQuestion.source_aweme_id && (
                          <button
                            onClick={() => {
                              setShowMoreMenu(false);
                              onOpenSourcePreview(selectedQuestion.source_aweme_id!);
                            }}
                            className="w-full px-3.5 py-2.5 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <FileText className="w-3.5 h-3.5 text-indigo-500" />
                            <span>管理原帖归档</span>
                          </button>
                        )}

                        <button
                          onClick={() => {
                            setShowMoreMenu(false);
                            onConvertItemType(selectedQuestion);
                          }}
                          className="w-full px-3.5 py-2.5 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <ArrowRightLeft className="w-3.5 h-3.5 text-violet-500" />
                          <span>
                            {isKnowledgeCard ? '转为面试真题' : '转为面试知识点'}
                          </span>
                        </button>

                        <button
                          onClick={() => {
                            setShowMoreMenu(false);
                            onDeleteQuestion(selectedQuestion);
                            setMobileView('list');
                          }}
                          className="w-full px-3.5 py-2.5 text-left flex items-center gap-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>删除此条目</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Segmented Pill Switcher: [ 深度解析 ] | [ 原帖图文/视频 ] */}
            <div className="px-3 pb-2">
              <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-white/8">
                <button
                  onClick={() => setDetailSubTab('content')}
                  className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                    detailSubTab === 'content'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                  <span>{isKnowledgeCard ? '结构化知识全文' : '题目与深度解析'}</span>
                </button>
                <button
                  onClick={() => setDetailSubTab('media')}
                  className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                    detailSubTab === 'media'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {selectedQuestion.source_media_type === 'video' ? (
                    <Film className="w-3.5 h-3.5 text-rose-500" />
                  ) : (
                    <ImageIcon className="w-3.5 h-3.5 text-cyan-500" />
                  )}
                  <span>
                    {selectedQuestion.source_media_type === 'video'
                      ? '原帖无水印视频'
                      : `原帖对照${mediaFiles.length ? ` (${mediaFiles.length})` : ''}`}
                  </span>
                </button>
              </div>
            </div>
          </header>

          {/* Scrollable Detail Content Area */}
          <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3.5 space-y-3.5">
            {detailSubTab === 'content' ? (
              <>
                {/* Question Header Card */}
                <div className="rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-white/10 p-4 shadow-2xs">
                  <div className="flex items-center gap-1.5 flex-wrap mb-2">
                    <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-500/30 font-mono text-xs font-bold">
                      #{selectedQuestion.id}
                    </span>
                    {isKnowledgeCard ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-violet-50 text-violet-700 border border-violet-200 dark:bg-violet-500/20 dark:text-violet-300 dark:border-violet-500/35">
                        <BookMarked className="w-3 h-3" />
                        面试知识点
                      </span>
                    ) : (
                      <span
                        className={`px-2 py-0.5 rounded-md text-xs font-semibold border ${getCompanyBadgeClass(
                          selectedQuestion.company
                        )}`}
                      >
                        {selectedQuestion.company}
                        {selectedQuestion.interview_round
                          ? ` · ${selectedQuestion.interview_round}`
                          : ''}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-md text-xs bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                      {selectedQuestion.category}
                    </span>
                    {detailLoading && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-500" />
                    )}
                  </div>

                  {(selectedQuestion.department_or_role ||
                    selectedQuestion.question_date ||
                    selectedQuestion.source_image_indices.length > 0) && (
                    <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-500 dark:text-slate-400 mb-2">
                      {selectedQuestion.department_or_role && (
                        <span>{selectedQuestion.department_or_role}</span>
                      )}
                      {selectedQuestion.question_date && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {selectedQuestion.question_date}
                        </span>
                      )}
                      {!isKnowledgeCard &&
                        selectedQuestion.source_image_indices.length > 0 && (
                          <button
                            onClick={() => {
                              const idx = selectedQuestion.source_image_indices[0] - 1;
                              if (idx >= 0) setActiveMediaIdx(idx);
                              setDetailSubTab('media');
                            }}
                            className="text-indigo-600 dark:text-cyan-400 font-medium underline"
                          >
                            看原图第 {selectedQuestion.source_image_indices.join(',')} 张 →
                          </button>
                        )}
                    </div>
                  )}

                  <h1 className="text-[16px] font-bold text-slate-900 dark:text-white leading-relaxed">
                    {selectedQuestion.question_text}
                  </h1>

                  {selectedQuestion.knowledge_tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {selectedQuestion.knowledge_tags.map((tag) => (
                        <button
                          key={tag}
                          onClick={() => {
                            setSelectedTag(selectedTag === tag ? '' : tag);
                            setMobileView('list');
                          }}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] border ${
                            selectedTag === tag
                              ? 'bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-500/25 dark:text-orange-200 dark:border-orange-400'
                              : 'bg-slate-100 text-slate-600 border-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:border-white/5'
                          }`}
                        >
                          <Tag className="w-2.5 h-2.5 text-orange-500" />
                          {tag}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Body Card: Knowledge vs Exam Co-Creation */}
                {isKnowledgeCard ? (
                  <div className="rounded-2xl bg-white dark:bg-slate-900/85 border border-violet-200/90 dark:border-violet-500/25 p-4 shadow-2xs">
                    <div className="flex items-center justify-between gap-2 flex-wrap pb-3 mb-3 border-b border-slate-100 dark:border-white/10">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-violet-700 dark:text-violet-300">
                        <BookOpen className="w-4 h-4" />
                        <span>多模态结构化知识笔记</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() =>
                            onCopyText(
                              `m-reanalyze-${selectedQuestion.id}`,
                              buildReanalyzeKnowledgePrompt(selectedQuestion)
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] bg-violet-50 text-violet-700 border border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30"
                        >
                          {copiedId === `m-reanalyze-${selectedQuestion.id}` ? (
                            <>
                              <Check className="w-3 h-3" />
                              已复制
                            </>
                          ) : (
                            <>
                              <RefreshCw className="w-3 h-3" />
                              重分析指令
                            </>
                          )}
                        </button>
                        {!editingAnswer && (
                          <button
                            onClick={() => onStartEditAnswer(selectedQuestion)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                          >
                            <Edit3 className="w-3 h-3" />
                            编辑
                          </button>
                        )}
                      </div>
                    </div>

                    {editingAnswer ? (
                      <div className="space-y-3">
                        <textarea
                          rows={14}
                          value={draftAnswer}
                          onChange={(e) => setDraftAnswer(e.target.value)}
                          className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-white/15 p-3 text-sm text-slate-900 dark:text-slate-100 font-mono leading-relaxed"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setEditingAnswer(false)}
                            className="px-3.5 py-2 rounded-xl text-xs bg-slate-200 dark:bg-slate-800"
                          >
                            取消
                          </button>
                          <button
                            onClick={onSaveAnswer}
                            disabled={savingAnswer}
                            className="px-4 py-2 rounded-xl text-xs font-semibold bg-violet-600 text-white"
                          >
                            {savingAnswer ? '保存中...' : '保存笔记'}
                          </button>
                        </div>
                      </div>
                    ) : detailLoading && !knowledgeBody ? (
                      <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-400">
                        <Loader2 className="w-4 h-4 animate-spin text-violet-500" />
                        <span>正在加载结构化知识正文...</span>
                      </div>
                    ) : (
                      <div className="markdown-body text-[14px]">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {knowledgeBody || '暂无结构化知识正文'}
                        </ReactMarkdown>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="rounded-2xl bg-white dark:bg-slate-900/85 border border-indigo-200/80 dark:border-indigo-500/25 p-4 shadow-2xs">
                      <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                          <Sparkles className="w-4 h-4 text-indigo-500" />
                          <span>人机共创解析</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() =>
                              onCopyText(
                                `m-discuss-${selectedQuestion.id}`,
                                buildAgentDiscussPrompt(selectedQuestion)
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-indigo-600 text-white shadow-2xs"
                          >
                            {copiedId === `m-discuss-${selectedQuestion.id}` ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                已复制指令
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                复制讨论指令
                              </>
                            )}
                          </button>
                          {!editingAnswer && isCurrentRevealed && (
                            <button
                              onClick={() => onStartEditAnswer(selectedQuestion)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              {selectedQuestion.my_answer ? '编辑' : '手写'}
                            </button>
                          )}
                        </div>
                      </div>

                      {editingAnswer ? (
                        <div className="space-y-3">
                          <textarea
                            rows={8}
                            value={draftAnswer}
                            onChange={(e) => setDraftAnswer(e.target.value)}
                            placeholder="输入正式回答（支持 Markdown）..."
                            className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-white/15 p-3 text-sm text-slate-900 dark:text-slate-100 font-mono"
                          />
                          <textarea
                            rows={3}
                            value={draftNotes}
                            onChange={(e) => setDraftNotes(e.target.value)}
                            placeholder="面试官追问链 & 踩坑要点（可选）..."
                            className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-white/15 p-2.5 text-sm text-slate-800 dark:text-slate-200"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => setEditingAnswer(false)}
                              className="px-3.5 py-2 rounded-xl text-xs bg-slate-200 dark:bg-slate-800"
                            >
                              取消
                            </button>
                            <button
                              onClick={onSaveAnswer}
                              disabled={savingAnswer}
                              className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white"
                            >
                              {savingAnswer ? '保存中...' : '保存答案'}
                            </button>
                          </div>
                        </div>
                      ) : blindMode && !isCurrentRevealed ? (
                        <div
                          onClick={onToggleRevealCurrent}
                          className="rounded-2xl border border-purple-300 dark:border-purple-500/35 bg-gradient-to-br from-purple-50 to-indigo-50/70 dark:from-purple-950/40 dark:to-slate-900 p-5 text-center select-none active:scale-[0.99] transition"
                        >
                          <EyeOff className="w-7 h-7 text-purple-600 dark:text-purple-400 mx-auto mb-2" />
                          <div className="text-sm font-bold text-slate-900 dark:text-white">
                            二刷盲测遮罩中
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                            请先在脑海中独立组织作答框架，轻点此卡片揭晓答案或原帖参考。
                          </p>
                          <div className="mt-3.5 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-purple-600 text-white shadow-xs">
                            <Eye className="w-3.5 h-3.5" />
                            <span>轻点揭晓核对</span>
                          </div>
                        </div>
                      ) : selectedQuestion.my_answer ? (
                        <div className="space-y-3">
                          {blindMode && (
                            <div className="rounded-xl bg-purple-50 dark:bg-purple-950/35 border border-purple-200 dark:border-purple-500/25 p-2.5 flex flex-col gap-2">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-purple-800 dark:text-purple-200">
                                  盲测自评：刚才默背掌握度如何？
                                </span>
                                <button
                                  onClick={onToggleRevealCurrent}
                                  className="text-[11px] text-purple-600 dark:text-purple-300"
                                >
                                  重新遮住
                                </button>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  onClick={() =>
                                    onStatusChange(selectedQuestion, 'done')
                                  }
                                  className="py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white flex items-center justify-center gap-1"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  熟练掌握
                                </button>
                                <button
                                  onClick={() =>
                                    onStatusChange(selectedQuestion, 'review')
                                  }
                                  className="py-2 rounded-xl text-xs font-semibold bg-amber-500 text-slate-950 flex items-center justify-center gap-1"
                                >
                                  <RotateCw className="w-3.5 h-3.5" />
                                  卡壳待二刷
                                </button>
                              </div>
                            </div>
                          )}

                          <div className="markdown-body text-[14px]">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                              {selectedQuestion.my_answer}
                            </ReactMarkdown>
                          </div>

                          {selectedQuestion.discussion_notes && (
                            <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/45 border border-indigo-200/80 dark:border-indigo-500/20 p-3 text-xs">
                              <div className="font-semibold text-indigo-700 dark:text-indigo-300 mb-1 flex items-center gap-1">
                                <MessageSquare className="w-3.5 h-3.5" />
                                追问扩展与踩坑笔记
                              </div>
                              <div className="whitespace-pre-wrap leading-relaxed text-indigo-950 dark:text-indigo-200">
                                {selectedQuestion.discussion_notes}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : detailLoading && hasCachedOrSummaryAnswer ? (
                        <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-400">
                          <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
                          <span>正在加载你的共创笔记...</span>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/15 bg-slate-50/70 dark:bg-slate-950/45 p-4 text-center">
                          <MessageSquarePlus className="w-6 h-6 text-indigo-500 mx-auto mb-1.5" />
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                            留白待共创（提取阶段零代写答案）
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                            先独立思考作答框架，再复制上方讨论指令与 Agent 推敲定稿后落库。
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Folded Blogger Reference */}
                    {(!blindMode || isCurrentRevealed) && (
                      <div className="rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-white/10 overflow-hidden shadow-2xs">
                        <button
                          onClick={() => setShowAuthorRef(!showAuthorRef)}
                          className="w-full px-4 py-3 flex items-center justify-between text-left"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <FileText className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                              原帖参考与背景摘录
                            </span>
                            {selectedQuestion.author_reference ? (
                              <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                                {showAuthorRef ? '收起' : '含参考'}
                              </span>
                            ) : (
                              <span className="shrink-0 text-[11px] text-slate-400">
                                无参考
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
                          <div className="px-4 pb-3.5 pt-2 border-t border-slate-100 dark:border-white/5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                            {selectedQuestion.author_reference ||
                              '原帖仅列出题目，作者未提供参考回答。'}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </>
            ) : (
              /* ------ DETAIL SUB-TAB 2: ORIGINAL DOUYIN MEDIA & CAPTION ------ */
              <div className="space-y-3">
                <div className="rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-white/10 overflow-hidden shadow-2xs">
                  {currentMediaUrl ? (
                    <div className="relative bg-slate-950 flex items-center justify-center min-h-[280px] max-h-[62dvh]">
                      {isCurrentVideo ? (
                        <video
                          key={currentMediaUrl}
                          src={currentMediaUrl}
                          poster={posterUrl}
                          controls
                          playsInline
                          preload="metadata"
                          className="max-h-[60dvh] w-full object-contain bg-black"
                        />
                      ) : (
                        <img
                          key={currentMediaUrl}
                          src={currentMediaUrl}
                          alt="抖音原帖图片"
                          decoding="async"
                          onClick={() => onOpenLightbox(currentMediaUrl)}
                          className="max-h-[60dvh] w-full object-contain select-none"
                        />
                      )}

                      {!isCurrentVideo && (
                        <button
                          onClick={() => onOpenLightbox(currentMediaUrl)}
                          className="absolute top-3 right-3 p-2 rounded-xl bg-black/65 text-white backdrop-blur-xs"
                        >
                          <Maximize2 className="w-4 h-4" />
                        </button>
                      )}

                      {!isCurrentVideo && mediaFiles.length > 1 && (
                        <>
                          <button
                            onClick={() =>
                              setActiveMediaIdx(
                                (p) => (p - 1 + mediaFiles.length) % mediaFiles.length
                              )
                            }
                            className="absolute left-2.5 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/65 text-white border border-white/15"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() =>
                              setActiveMediaIdx((p) => (p + 1) % mediaFiles.length)
                            }
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/65 text-white border border-white/15"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-black/70 text-white text-[11px] backdrop-blur-xs">
                            {activeMediaIdx + 1} / {mediaFiles.length}
                            {selectedQuestion.source_image_indices.includes(
                              activeMediaIdx + 1
                            )
                              ? ' · 本题出处页'
                              : ''}
                          </div>
                        </>
                      )}
                    </div>
                  ) : detailLoading ? (
                    <div className="min-h-[260px] flex items-center justify-center gap-2 text-xs text-slate-400">
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
                      <span>正在加载原帖媒体...</span>
                    </div>
                  ) : (
                    <div className="p-10 text-center text-xs text-slate-400">
                      该条目为长文正文或暂无本地媒体文件
                    </div>
                  )}

                  {/* Filmstrip Thumbnails */}
                  {selectedQuestion.source_media_type !== 'video' &&
                    mediaFiles.length > 1 && (
                      <div className="p-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-t border-slate-100 dark:border-white/10">
                        {mediaFiles.map((rel, idx) => {
                          const isHit = selectedQuestion.source_image_indices.includes(
                            idx + 1
                          );
                          return (
                            <button
                              key={rel}
                              onClick={() => setActiveMediaIdx(idx)}
                              className={`relative shrink-0 w-12 h-14 rounded-lg overflow-hidden border ${
                                idx === activeMediaIdx
                                  ? 'border-indigo-500 ring-2 ring-indigo-500/40'
                                  : isHit
                                  ? 'border-cyan-500'
                                  : 'border-slate-200 dark:border-white/10 opacity-65'
                              }`}
                            >
                              {renderLazyImage(
                                `/media/${rel}`,
                                `thumb-${idx + 1}`,
                                'w-full h-full object-cover'
                              )}
                              <span className="absolute bottom-0 right-0 px-1 text-[9px] bg-black/75 text-white">
                                {idx + 1}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                </div>

                {/* Source Post Info */}
                <div className="rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-white/10 p-4 text-xs space-y-2 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-300">
                      原作者：
                      <strong className="text-slate-900 dark:text-white">
                        @{selectedQuestion.source_author_name || '未知'}
                      </strong>
                    </span>
                    <div className="flex items-center gap-3">
                      {selectedQuestion.source_aweme_id && (
                        <button
                          onClick={() =>
                            onOpenSourcePreview(selectedQuestion.source_aweme_id!)
                          }
                          className="text-slate-500 dark:text-slate-400 underline"
                        >
                          源管理
                        </button>
                      )}
                      {selectedQuestion.source_url && (
                        <a
                          href={selectedQuestion.source_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-300 font-medium"
                        >
                          抖音原帖
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                  {selectedQuestion.source_desc_text && (
                    <div>
                      <p
                        className={`text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed ${
                          showSourceDesc ? '' : 'line-clamp-6'
                        }`}
                      >
                        {selectedQuestion.source_desc_text}
                      </p>
                      {selectedQuestion.source_desc_text.length > 130 && (
                        <button
                          onClick={() => setShowSourceDesc(!showSourceDesc)}
                          className="text-indigo-600 dark:text-indigo-300 mt-1.5 font-medium"
                        >
                          {showSourceDesc ? '收起正文' : '展开完整原帖长文'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Sticky Thumb Dock: Prev / Random / Next (strict single-line flex, never wraps) */}
          <footer className="shrink-0 z-30 pb-safe bg-white/94 dark:bg-slate-950/94 backdrop-blur-xl border-t border-slate-200/85 dark:border-white/10">
            <div className="px-3 py-2 flex items-center gap-2">
              <button
                onClick={() => onStepQuestion(-1)}
                disabled={currentIdxInList <= 0}
                className="shrink-0 px-3.5 py-2.5 rounded-xl text-xs font-medium whitespace-nowrap bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/10 disabled:opacity-35 inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4 shrink-0" />
                <span>上一题</span>
              </button>

              <button
                onClick={() => {
                  setDetailSubTab('content');
                  onPickRandom();
                }}
                disabled={questionSummaries.length === 0}
                className="flex-1 min-w-0 px-3 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">随机下一题</span>
              </button>

              <button
                onClick={() => onStepQuestion(1)}
                disabled={
                  currentIdxInList < 0 ||
                  currentIdxInList + 1 >= questionSummaries.length
                }
                className="shrink-0 px-3.5 py-2.5 rounded-xl text-xs font-medium whitespace-nowrap bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/10 disabled:opacity-35 inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <span>下一题</span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </footer>
        </>
      ) : (
        /* ================================================================= */
        /* CASE 2: MOBILE MASTER DIRECTORY LIST / SOURCES ARCHIVE + TAB BAR  */
        /* ================================================================= */
        <>
          {/* Compact Top App Header */}
          <header className="shrink-0 z-30 pt-safe bg-white/92 dark:bg-slate-950/88 backdrop-blur-xl border-b border-slate-200/85 dark:border-white/10">
            <div className="px-3.5 h-13 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-cyan-500 flex items-center justify-center shadow-xs shrink-0">
                  <Sparkles className="w-4 h-4 text-white" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate">
                      InterviewSkills
                    </span>
                    <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30 shrink-0">
                      攻克 {masteryPct}%
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    真题 {examTotal} · 知识点 {knowledgeTotal} · 收藏源{' '}
                    {stats?.sources.total ?? 0}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {activeTab !== 'sources' && activeTab !== 'knowledge' && (
                  <button
                    onClick={() => setBlindMode(!blindMode)}
                    className={`p-2 rounded-xl border transition ${
                      blindMode
                        ? 'bg-purple-600 text-white border-purple-600'
                        : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:border-white/10'
                    }`}
                    title="二刷盲测开关"
                  >
                    {blindMode ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                )}

                {canInstallPwa && (
                  <button
                    onClick={onInstallPwa}
                    className="p-2 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30"
                    title="安装到手机主屏幕 / 桌面应用"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                )}

                <button
                  onClick={onOpenAddUrlModal}
                  className="p-2 rounded-xl bg-indigo-600 text-white shadow-2xs"
                  title="添加抖音链接"
                >
                  <Plus className="w-4 h-4" />
                </button>

                <button
                  onClick={onToggleTheme}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-amber-300"
                  title="切换深浅主题"
                >
                  {theme === 'dark' ? (
                    <Sun className="w-4 h-4" />
                  ) : (
                    <Moon className="w-4 h-4" />
                  )}
                </button>

                {authEnabled && (
                  <button
                    onClick={onLockLogout}
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-rose-300"
                    title="锁定并退出登录"
                  >
                    <Lock className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Search & Quick Horizontal Filter Strip (for Question / Knowledge Tabs) */}
            {activeTab !== 'sources' && (
              <div className="px-3.5 pb-2.5 space-y-2">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={
                        activeTab === 'knowledge'
                          ? '搜索知识点标题或概念...'
                          : '搜索题干、公司、考点（如 MCP / RAG）...'
                      }
                      className="w-full pl-8 pr-7 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200/90 dark:border-white/10 text-[14px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
                    />
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <button
                    onClick={() => setShowFilterSheet(true)}
                    className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border ${
                      activeFilterCount > 0
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                        : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>筛选</span>
                    {activeFilterCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/25 text-white">
                        {activeFilterCount}
                      </span>
                    )}
                  </button>

                  <button
                    onClick={onRefresh}
                    className="shrink-0 p-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-300"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        loading ? 'animate-spin text-indigo-500' : ''
                      }`}
                    />
                  </button>
                </div>

                {/* Horizontal Quick Pills: Active Filters + Quick Hot Companies / Tags */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {hasActiveFilter && (
                    <button
                      onClick={onResetAllFilters}
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30"
                    >
                      <RotateCcw className="w-3 h-3" />
                      重置
                    </button>
                  )}
                  {selectedCompany && (
                    <button
                      onClick={() => setSelectedCompany('')}
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-indigo-600 text-white"
                    >
                      {selectedCompany} <X className="w-3 h-3" />
                    </button>
                  )}
                  {selectedCategory && (
                    <button
                      onClick={() => setSelectedCategory('')}
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-600 text-white"
                    >
                      {selectedCategory} <X className="w-3 h-3" />
                    </button>
                  )}
                  {selectedTag && (
                    <button
                      onClick={() => setSelectedTag('')}
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-orange-500 text-white"
                    >
                      #{selectedTag} <X className="w-3 h-3" />
                    </button>
                  )}
                  {selectedSourceId && (
                    <button
                      onClick={() => setSelectedSourceId('')}
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-cyan-600 text-white"
                    >
                      同帖套题 <X className="w-3 h-3" />
                    </button>
                  )}

                  {/* Quick Top Pills */}
                  {activeTab === 'knowledge'
                    ? (stats?.categories || []).slice(0, 8).map((cat) => (
                        <button
                          key={cat.name}
                          onClick={() =>
                            setSelectedCategory(
                              selectedCategory === cat.name ? '' : cat.name
                            )
                          }
                          className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] border ${
                            selectedCategory === cat.name
                              ? 'bg-violet-600 text-white border-violet-600'
                              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                          }`}
                        >
                          {cat.name} ({cat.count})
                        </button>
                      ))
                    : (stats?.companies || [])
                        .filter((c) => c.name !== '通用高频')
                        .slice(0, 8)
                        .map((comp) => (
                          <button
                            key={comp.name}
                            onClick={() =>
                              setSelectedCompany(
                                selectedCompany === comp.name ? '' : comp.name
                              )
                            }
                            className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] border ${
                              selectedCompany === comp.name
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                            }`}
                          >
                            {comp.name} ({comp.count})
                          </button>
                        ))}
                </div>
              </div>
            )}
          </header>

          {/* Main Scroll Body: Virtualized Questions OR Sources Grid */}
          {activeTab !== 'sources' ? (
            <main className="flex-1 min-h-0 flex flex-col bg-white dark:bg-slate-900/65">
              <div className="shrink-0 px-3.5 py-1.5 bg-slate-50/90 dark:bg-slate-900/95 border-b border-slate-200/70 dark:border-white/5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  共匹配{' '}
                  <strong className="text-slate-900 dark:text-white">
                    {questionSummaries.length}
                  </strong>{' '}
                  {activeTab === 'knowledge' ? '篇知识点' : '道题目'}
                </span>
                <button
                  onClick={() => {
                    setCapsuleMode('tags');
                    setShowFilterSheet(true);
                  }}
                  className="inline-flex items-center gap-1 text-orange-600 dark:text-orange-300 font-medium"
                >
                  <Flame className="w-3 h-3" />
                  <span>高频考点榜 ({stats?.hot_tags?.length ?? 0})</span>
                </button>
              </div>

              <div
                ref={leftListScrollRef}
                onScroll={onQuestionListScroll}
                className="flex-1 min-h-0 overflow-y-auto"
              >
                {questionSummaries.length === 0 ? (
                  <div className="p-12 text-center text-xs text-slate-400">
                    {loading ? '正在加载题库索引...' : '当前筛选条件下暂无匹配记录'}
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
                      {visibleQuestions.map((q) => renderSummaryRow(q))}
                    </div>
                  </div>
                )}
              </div>
            </main>
          ) : (
            /* ------ MOBILE SOURCES ARCHIVE GRID ------ */
            <main className="flex-1 min-h-0 flex flex-col">
              <div className="shrink-0 px-3.5 py-2 bg-white dark:bg-slate-900/80 border-b border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
                <div className="flex items-center gap-1">
                  {[
                    { key: '', label: '全部' },
                    { key: 'extracted', label: '已提取' },
                    { key: 'pending', label: '待提取' },
                    { key: 'skipped', label: '已跳过' },
                  ].map((f) => (
                    <button
                      key={f.key}
                      onClick={() => setSourceStatusFilter(f.key)}
                      className={`px-2.5 py-1 rounded-lg text-xs ${
                        sourceStatusFilter === f.key
                          ? 'bg-indigo-600 text-white font-medium'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-slate-400 shrink-0">
                  {sourceSummaries.length} 条归档
                </span>
              </div>

              <div
                ref={sourcesScrollRef}
                className="flex-1 min-h-0 overflow-y-auto p-3"
              >
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {visibleSources.map((src) => (
                    <div
                      key={src.aweme_id}
                      onClick={() => onOpenSourcePreview(src.aweme_id)}
                      className="rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-white/10 overflow-hidden flex flex-col shadow-2xs active:scale-[0.99] transition"
                    >
                      <div className="relative h-32 bg-slate-200 dark:bg-slate-950">
                        {src.cover_file && !src.cover_file.endsWith('.mp4') ? (
                          renderLazyImage(
                            `/media/${src.cover_file}`,
                            src.desc_preview,
                            'w-full h-full object-cover'
                          )
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[11px] text-slate-400">
                            {src.has_mp4 ? '无水印视频' : '长文'}
                          </div>
                        )}
                        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 text-white text-[10px]">
                          {src.media_type === 'note'
                            ? `图文(${src.media_count})`
                            : '视频'}
                        </span>
                        <span
                          className={`absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded text-[10px] font-medium ${
                            src.extract_status === 'extracted'
                              ? 'bg-emerald-500 text-white'
                              : src.extract_status === 'pending'
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-slate-800/90 text-slate-300'
                          }`}
                        >
                          {src.extract_status === 'extracted'
                            ? `${src.question_count || 0}题`
                            : src.extract_status === 'pending'
                            ? '待提'
                            : '跳过'}
                        </span>
                      </div>
                      <div className="p-2.5 flex-1 flex flex-col justify-between gap-1.5">
                        <p className="text-xs text-slate-700 dark:text-slate-200 line-clamp-2 leading-snug">
                          {src.desc_preview || '（内容见原图）'}
                        </p>
                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                          <span className="truncate max-w-[80px]">
                            @{src.author_name}
                          </span>
                          <span>{(src.published_at || '').slice(5, 10)}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {visibleSourcesCount < sourceSummaries.length && (
                  <div
                    ref={sourcesSentinelRef}
                    className="py-5 text-center text-xs text-slate-400 flex items-center justify-center gap-2"
                  >
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-500" />
                    <span>加载更多归档...</span>
                  </div>
                )}
              </div>
            </main>
          )}

          {/* Harmonious Unified Glass Bottom Navigation Bar */}
          <nav className="shrink-0 z-30 pb-safe bg-white/95 dark:bg-slate-950/94 backdrop-blur-xl border-t border-slate-200/85 dark:border-white/10 shadow-[0_-4px_20px_-10px_rgba(15,23,42,0.08)]">
            <div className="px-2 h-15 grid grid-cols-4 gap-1 items-center max-w-lg mx-auto">
              {/* Tab 1: 面试真题 */}
              <button
                onClick={() => {
                  setActiveTab('question');
                  setMobileView('list');
                }}
                className="group flex flex-col items-center justify-center gap-1 py-1 min-w-0 cursor-pointer"
              >
                <div
                  className={`w-12 h-7 rounded-full flex items-center justify-center transition-all ${
                    activeTab === 'question'
                      ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-300'
                      : 'text-slate-500 dark:text-slate-400 group-hover:bg-slate-100 dark:group-hover:bg-white/5'
                  }`}
                >
                  <Target className="w-4 h-4 shrink-0" />
                </div>
                <span
                  className={`text-[11px] leading-none whitespace-nowrap truncate max-w-full ${
                    activeTab === 'question'
                      ? 'text-indigo-700 dark:text-indigo-300 font-semibold'
                      : 'text-slate-500 dark:text-slate-400 font-medium'
                  }`}
                >
                  真题
                  <span className="ml-0.5 text-[10px] opacity-75 font-normal">
                    {examTotal}
                  </span>
                </span>
              </button>

              {/* Tab 2: 面试知识点 */}
              <button
                onClick={() => {
                  setActiveTab('knowledge');
                  setMobileView('list');
                }}
                className="group flex flex-col items-center justify-center gap-1 py-1 min-w-0 cursor-pointer"
              >
                <div
                  className={`w-12 h-7 rounded-full flex items-center justify-center transition-all ${
                    activeTab === 'knowledge'
                      ? 'bg-violet-100 text-violet-700 dark:bg-violet-500/25 dark:text-violet-300'
                      : 'text-slate-500 dark:text-slate-400 group-hover:bg-slate-100 dark:group-hover:bg-white/5'
                  }`}
                >
                  <BookMarked className="w-4 h-4 shrink-0" />
                </div>
                <span
                  className={`text-[11px] leading-none whitespace-nowrap truncate max-w-full ${
                    activeTab === 'knowledge'
                      ? 'text-violet-700 dark:text-violet-300 font-semibold'
                      : 'text-slate-500 dark:text-slate-400 font-medium'
                  }`}
                >
                  知识点
                  <span className="ml-0.5 text-[10px] opacity-75 font-normal">
                    {knowledgeTotal}
                  </span>
                </span>
              </button>

              {/* Tab 3: 收藏源归档 */}
              <button
                onClick={() => {
                  setActiveTab('sources');
                  setMobileView('list');
                }}
                className="group flex flex-col items-center justify-center gap-1 py-1 min-w-0 cursor-pointer"
              >
                <div
                  className={`w-12 h-7 rounded-full flex items-center justify-center transition-all ${
                    activeTab === 'sources'
                      ? 'bg-cyan-100 text-cyan-800 dark:bg-cyan-500/25 dark:text-cyan-300'
                      : 'text-slate-500 dark:text-slate-400 group-hover:bg-slate-100 dark:group-hover:bg-white/5'
                  }`}
                >
                  <Layers className="w-4 h-4 shrink-0" />
                </div>
                <span
                  className={`text-[11px] leading-none whitespace-nowrap truncate max-w-full ${
                    activeTab === 'sources'
                      ? 'text-cyan-800 dark:text-cyan-300 font-semibold'
                      : 'text-slate-500 dark:text-slate-400 font-medium'
                  }`}
                >
                  收藏源
                  <span className="ml-0.5 text-[10px] opacity-75 font-normal">
                    {stats?.sources.total ?? 0}
                  </span>
                </span>
              </button>

              {/* Action 4: 随机抽题 (unified vertical rhythm, never wraps!) */}
              <button
                onClick={() => {
                  if (activeTab === 'sources') {
                    setActiveTab('question');
                    setPendingRandomOpen(true);
                    return;
                  }
                  onPickRandom();
                  setDetailSubTab('content');
                  setMobileView('detail');
                }}
                className="group flex flex-col items-center justify-center gap-1 py-1 min-w-0 active:scale-95 transition cursor-pointer"
              >
                <div className="w-12 h-7 rounded-full bg-gradient-to-r from-indigo-600/12 to-cyan-500/16 dark:from-indigo-500/25 dark:to-cyan-500/25 border border-indigo-200/80 dark:border-indigo-400/30 text-indigo-600 dark:text-cyan-300 flex items-center justify-center group-hover:from-indigo-600 group-hover:to-cyan-500 group-hover:text-white group-hover:border-transparent transition-all">
                  <Shuffle className="w-3.5 h-3.5 shrink-0" />
                </div>
                <span className="text-[11px] leading-none whitespace-nowrap font-semibold text-indigo-600 dark:text-cyan-300">
                  随机一题
                </span>
              </button>
            </div>
          </nav>
        </>
      )}

      {/* ================================================================= */}
      {/* MOBILE FILTER BOTTOM SHEET DRAWER                                 */}
      {/* ================================================================= */}
      {showFilterSheet && (
        <div
          onClick={() => setShowFilterSheet(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex flex-col justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-t-3xl border-t border-slate-200 dark:border-white/15 max-h-[82dvh] flex flex-col pb-safe shadow-2xl"
          >
            {/* Sheet Handle & Header */}
            <div className="px-5 pt-3 pb-2.5 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-indigo-500" />
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  多维筛选与高频考点榜
                </span>
              </div>
              <div className="flex items-center gap-2">
                {hasActiveFilter && (
                  <button
                    onClick={onResetAllFilters}
                    className="text-xs text-rose-600 dark:text-rose-400 font-medium"
                  >
                    清空条件
                  </button>
                )}
                <button
                  onClick={() => setShowFilterSheet(false)}
                  className="p-1 text-slate-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-4 overflow-y-auto space-y-4 text-xs">
              {/* Mode Switcher: Company vs Hot Tags */}
              <div>
                <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-white/10 mb-2.5">
                  <button
                    onClick={() => setCapsuleMode('primary')}
                    className={`py-1.5 rounded-lg font-medium flex items-center justify-center gap-1 ${
                      capsuleMode === 'primary'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-500'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5 text-cyan-500" />
                    <span>{activeTab === 'knowledge' ? '技术领域' : '按面试公司'}</span>
                  </button>
                  <button
                    onClick={() => setCapsuleMode('tags')}
                    className={`py-1.5 rounded-lg font-medium flex items-center justify-center gap-1 ${
                      capsuleMode === 'tags'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-500'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5 text-orange-500" />
                    <span>高频考点词条 ({stats?.hot_tags?.length ?? 0})</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto pr-1">
                  {capsuleMode === 'tags' ? (
                    <>
                      <button
                        onClick={() => setSelectedTag('')}
                        className={`px-2.5 py-1 rounded-lg border ${
                          !selectedTag
                            ? 'bg-orange-500 text-white border-orange-500 font-medium'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-white/10'
                        }`}
                      >
                        全部考点
                      </button>
                      {(stats?.hot_tags || []).map((t) => (
                        <button
                          key={t.name}
                          onClick={() =>
                            setSelectedTag(selectedTag === t.name ? '' : t.name)
                          }
                          className={`px-2.5 py-1 rounded-lg border ${
                            selectedTag === t.name
                              ? 'bg-orange-500 text-white border-orange-500 font-medium'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                          }`}
                        >
                          {t.name} ({t.count})
                        </button>
                      ))}
                    </>
                  ) : activeTab === 'knowledge' ? (
                    (stats?.categories || []).map((cat) => (
                      <button
                        key={cat.name}
                        onClick={() =>
                          setSelectedCategory(
                            selectedCategory === cat.name ? '' : cat.name
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg border ${
                          selectedCategory === cat.name
                            ? 'bg-violet-600 text-white border-violet-600 font-medium'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-white/10'
                        }`}
                      >
                        {cat.name} ({cat.count})
                      </button>
                    ))
                  ) : (
                    <>
                      <button
                        onClick={() => setSelectedCompany('')}
                        className={`px-2.5 py-1 rounded-lg border ${
                          !selectedCompany
                            ? 'bg-indigo-600 text-white border-indigo-600 font-medium'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-white/10'
                        }`}
                      >
                        全部公司
                      </button>
                      {(stats?.companies || []).map((comp) => (
                        <button
                          key={comp.name}
                          onClick={() =>
                            setSelectedCompany(
                              selectedCompany === comp.name ? '' : comp.name
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg border ${
                            selectedCompany === comp.name
                              ? 'bg-indigo-600 text-white border-indigo-600 font-medium'
                              : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-white/10'
                          }`}
                        >
                          {comp.name} ({comp.count})
                        </button>
                      ))}
                    </>
                  )}
                </div>
              </div>

              {/* Technical Category */}
              {activeTab !== 'knowledge' && (
                <div>
                  <div className="font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    技术分类（含脱敏提纯「场景设计」）
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      onClick={() => setSelectedCategory('')}
                      className={`px-2.5 py-1 rounded-lg border ${
                        !selectedCategory
                          ? 'bg-emerald-600 text-white border-emerald-600 font-medium'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-white/10'
                      }`}
                    >
                      全部分类
                    </button>
                    {(stats?.categories || []).map((cat) => (
                      <button
                        key={cat.name}
                        onClick={() =>
                          setSelectedCategory(
                            selectedCategory === cat.name ? '' : cat.name
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg border ${
                          selectedCategory === cat.name
                            ? 'bg-emerald-600 text-white border-emerald-600 font-medium'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-white/10'
                        }`}
                      >
                        {cat.name} ({cat.count})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Study Status & Starred */}
              {activeTab !== 'knowledge' && (
                <div>
                  <div className="font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    学习状态与重点标记
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { key: '', label: '全部状态' },
                      { key: 'todo', label: '待讨论' },
                      { key: 'discussing', label: '讨论中' },
                      { key: 'done', label: '已攻克' },
                      { key: 'review', label: '待二刷' },
                    ].map((st) => (
                      <button
                        key={st.key}
                        onClick={() => setSelectedStatus(st.key)}
                        className={`px-2.5 py-1 rounded-lg border ${
                          selectedStatus === st.key
                            ? 'bg-indigo-600 text-white border-indigo-600 font-medium'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-white/10'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                    <button
                      onClick={() => setStarredOnly(!starredOnly)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border ${
                        starredOnly
                          ? 'bg-amber-500 text-slate-950 border-amber-500 font-medium'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-white/10'
                      }`}
                    >
                      <Star className="w-3 h-3" />
                      仅看星标
                    </button>
                  </div>
                </div>
              )}

              {/* Sort Order */}
              <div>
                <div className="font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  排序规则
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { key: 'newest', label: '最新面经优先' },
                    { key: 'oldest', label: '最早时间优先' },
                    { key: 'updated', label: '最近更新优先' },
                    { key: 'id_asc', label: '题号从小到大' },
                  ].map((s) => (
                    <button
                      key={s.key}
                      onClick={() => setSortBy(s.key)}
                      className={`py-2 rounded-xl border text-center ${
                        sortBy === s.key
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-semibold'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-white/10'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 pt-2 border-t border-slate-100 dark:border-white/10">
              <button
                onClick={() => setShowFilterSheet(false)}
                className="w-full py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
              >
                查看匹配的 {questionSummaries.length} 条记录
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
