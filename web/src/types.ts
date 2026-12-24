export type QuestionStatus = 'todo' | 'discussing' | 'done' | 'review';
export type ItemType = 'question' | 'knowledge';

export interface QuestionSummary {
  id: number;
  source_aweme_id: string | null;
  item_type: ItemType;
  question_text: string;
  company: string;
  department_or_role: string | null;
  interview_round: string | null;
  question_date: string | null;
  category: string;
  knowledge_tags: string[];
  status: QuestionStatus;
  is_starred: boolean;
  updated_at: string;
  has_author_reference: boolean;
  has_my_answer: boolean;
}

export interface Question {
  id: number;
  source_aweme_id: string | null;
  source_image_indices: number[];
  item_type: ItemType;
  question_text: string;
  company: string;
  department_or_role: string | null;
  interview_round: string | null;
  question_date: string | null;
  category: string;
  knowledge_tags: string[];
  author_reference: string | null;
  my_answer: string | null;
  discussion_notes: string | null;
  status: QuestionStatus;
  is_starred: boolean;
  created_at: string;
  updated_at: string;
  answered_at: string | null;
  // Joined source fields
  source_url?: string | null;
  source_media_type?: 'note' | 'video' | null;
  source_desc_text?: string | null;
  source_author_name?: string | null;
  source_published_at?: string | null;
  source_media_files?: string[];
  source_tags?: string[];
}

export interface SourceSummary {
  aweme_id: string;
  collects_id: string;
  collects_name: string;
  media_type: 'note' | 'video';
  url: string;
  desc_preview: string;
  author_name: string;
  author_unique_id: string;
  published_at: string;
  cover_file: string;
  media_count: number;
  has_mp4: boolean;
  extract_status: 'pending' | 'extracted' | 'skipped' | 'failed';
  synced_at: string;
  question_count?: number;
}

export interface SourceItem {
  aweme_id: string;
  collects_id: string;
  collects_name: string;
  media_type: 'note' | 'video';
  url: string;
  desc_text: string;
  tags: string[];
  author_name: string;
  author_unique_id: string;
  published_at: string;
  media_files: string[];
  cover_file: string;
  extract_status: 'pending' | 'extracted' | 'skipped' | 'failed';
  extract_note: string;
  synced_at: string;
  question_count?: number;
  questions?: Question[];
}

export interface DashboardStats {
  sources: {
    total: number;
    pending: number;
    extracted: number;
    last_synced_at: string | null;
  };
  questions: {
    total: number;
    question_type_count?: number;
    knowledge_type_count?: number;
    todo: number;
    discussing: number;
    done: number;
    review: number;
    starred: number;
  };
  companies: { name: string; count: number }[];
  categories: { name: string; count: number }[];
  hot_tags: { name: string; count: number }[];
  timeline: { month: string; count: number }[];
}
