import axios from 'axios';

export type UserRole = 'student' | 'teacher' | 'admin';
export type FormCategory = 'Teacher' | 'Course' | 'Facility';

export interface UserProfile {
  id: number;
  username: string;
  name: string;
  role: UserRole;
}

export interface QuestionItem {
  id: string;
  text: string;
  type: 'rating' | 'text';
}

export interface FeedbackForm {
  id: number;
  title: string;
  category: FormCategory;
  description: string;
  created_by: string;
  questions: QuestionItem[];
  created_at: string;
  response_count: number;
  has_submitted: boolean;
}

export interface RatingStat {
  question_id: string;
  short_label: string;
  question_text: string;
  average_score: number;
  response_count: number;
  distribution: Record<number, number>;
}

export interface CommentItem {
  id: string;
  question_text: string;
  comment: string;
  submitted_at: string;
}

export interface FormReportData {
  form: {
    id: number;
    title: string;
    category: FormCategory;
    description: string;
    created_by: string;
    created_at: string;
  };
  total_responses: number;
  overall_average: number;
  rating_stats: RatingStat[];
  comments: CommentItem[];
}

export interface AiSummaryData {
  key_strengths: string;
  areas_for_improvement: string;
  actionable_recommendation: string;
}

let inMemoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (inMemoryAuthToken) {
    config.headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }
  return config;
});

export function extractApiError(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === 'string' && detail.trim()) {
      return detail;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
