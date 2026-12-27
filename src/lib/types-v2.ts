/**
 * Additive Academy 2.0 Data Models.
 * All types are backward-compatible with existing Firestore collections.
 */

export type VideoProcessingState =
  | 'DRAFT'
  | 'UPLOADING'
  | 'PROCESSING'
  | 'READY'
  | 'REVIEW_REQUIRED'
  | 'SCHEDULED'
  | 'PUBLISHED'
  | 'FAILED'
  | 'ARCHIVED';

export type VideoAccessTier = 'free' | 'premium';
export type VideoProviderType = 'youtube' | 'cloudflare_r2' | 'cloudflare_stream' | 'bunny_stream' | 'mock_staging';
export type ContentLanguage = 'English' | 'Tamil' | 'Hindi';

export interface VideoChapterTimestamp {
  id: string;
  label: string;
  seconds: number;
}

export type VideoChapter = VideoChapterTimestamp;

export interface LessonLanguageVariant {
  language: ContentLanguage;
  provider: VideoProviderType;
  providerAssetId: string; // YouTube ID, Cloudflare R2 object key, Stream UID, or mock asset ID
  subtitleAssetId?: string;
  durationSeconds?: number;
  fileSizeBytes?: number;
  uploadedAt?: string;
  title?: string;
  description?: string;
  captionsUrl?: string;
  transcriptText?: string;
  revisionPdfId?: string;
  chapters?: VideoChapterTimestamp[];
  status: VideoProcessingState;
}

export interface LessonTopicMapping {
  topicId: string;
  topicName: string;
  subjectName?: string;
}

export interface AcademyLesson {
  id: string;
  episodeId: string; // e.g., B-MATH-EP001
  title: string;
  description: string;
  examCategories: ('MTS' | 'POSTMAN' | 'PA' | 'IP' | 'GROUP B')[];
  part?: 'Part A' | 'Part B';
  subjectName: string;
  chapterName?: string;
  topicId?: string;
  topicName?: string;
  subtopicName?: string;
  topicIds?: string[];
  topicMappings?: LessonTopicMapping[];
  displayOrder?: number;
  accessTier: VideoAccessTier;
  permittedPlans?: string[]; // e.g., ['premium_monthly', 'premium_quarterly']
  thumbnailUrl?: string;
  thumbnailObjectKey?: string;
  variants: Partial<Record<ContentLanguage, LessonLanguageVariant>>;
  relatedMaterialIds?: string[];
  relatedMcqTopicId?: string;
  officialReference?: string;
  amendmentIds?: string[];
  status: VideoProcessingState;
  scheduledPublishAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface VideoNote {
  id: string;
  videoId: string;
  timestampSeconds: number;
  text: string;
  createdAt: number;
}

export interface MistakeRecord {
  id: string;
  userId: string;
  questionId: string;
  questionText: string;
  options: string[];
  selectedAnswer: string;
  correctAnswer: string;
  explanation?: string;
  examCategory: string;
  subjectName?: string;
  topicId?: string;
  topicName?: string;
  attemptDate: string;
  wrongCount: number;
  mastered: boolean;
  nextRevisionDate: string; // Spaced repetition: 1, 3, 7, 15, 30 days
  intervalStep: number; // 0..4
  relatedLessonId?: string;
}

export interface AmendmentRecord {
  id: string;
  title: string;
  department: string;
  orderNumber: string;
  orderDate: string;
  effectiveDate: string;
  officialSource: string;
  previousProvision: string;
  revisedProvision: string;
  simpleExplanation: string;
  examRelevance: 'High' | 'Medium' | 'Informational';
  applicableExams: ('MTS' | 'POSTMAN' | 'PA' | 'IP' | 'GROUP B')[];
  relatedTopics: string[];
  approvalStatus: 'draft' | 'in_review' | 'approved';
  flaggedForReviewCount?: number;
  updatedAt: string;
}

export interface PYQRecord {
  id: string;
  examCategory: 'MTS' | 'POSTMAN' | 'PA' | 'IP' | 'GROUP B';
  year: number;
  circle: string;
  paper: string;
  subject: string;
  topic: string;
  questionText: string;
  options: string[];
  correctAnswer: string;
  explanation?: string;
  sourceType: 'verified_pyq' | 'memory_based' | 'model_question';
  officialKeyStatus: 'verified' | 'provisional';
  amendedNote?: string;
  language: ContentLanguage;
}

export interface SubscriptionPlanConfig {
  id: string;
  name: string;
  tier: 'free' | 'pro' | 'premium';
  priceInr: number;
  validityType: 'calendar_month' | 'fixed_days';
  validityDays: number;
  examEntitlements: ('MTS' | 'POSTMAN' | 'PA' | 'IP' | 'GROUP B')[];
  features: {
    videoAccess: 'free_only' | 'all_premium';
    premiumPdfAccess: boolean;
    mcqAccess: boolean;
    dailyTests: boolean;
    weeklyTests: boolean;
    mockTests: boolean;
    examHistory: boolean;
    analytics: boolean;
    aiDoubts: boolean;
  };
  isLive: boolean; // false = DRAFT plan awaiting owner approval
  isOneTimePurchase: boolean;
  description: string;
}
