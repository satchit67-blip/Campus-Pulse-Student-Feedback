export type UserRole = 'student' | 'teacher' | 'admin';
export type FormCategory = 'Teacher' | 'Course' | 'Facility';
export type QuestionType = 'rating' | 'text';

export interface UserProfile {
  id?: number;
  username: string;
  name: string;
  role: UserRole;
}

export interface QuestionItem {
  id: string;
  text: string;
  type: QuestionType;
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

export interface StudentComment {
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
  comments: StudentComment[];
}

export interface AISummaryResult {
  source: string;
  summary: {
    key_strengths: string;
    areas_for_improvement: string;
    actionable_recommendation: string;
  };
}
