import type { AcademyLesson, ContentLanguage, VideoChapter } from '@/lib/types-v2';

export type EpisodeUpdateKind =
  | 'initial_import'
  | 'draft_update'
  | 'published_revision'
  | 'academic_correction'
  | 'video_replacement'
  | 'material_revision'
  | 'question_bank_update';

export interface EpisodePdfBundle {
  comprehensiveNotes?: string;
  quickRevisionShortcuts?: string;
  practiceBankMockTest?: string;
  detailedAnswerExplanations?: string;
}

export interface EpisodeLanguageBundle {
  videoFile: string;
  provider: 'cloudflare_stream' | 'youtube' | 'mock_staging';
  providerAssetId: string;
  durationSeconds: number;
  thumbnailFile?: string;
  subtitleFile?: string;
  chapters: VideoChapter[];
  pdfs: EpisodePdfBundle;
}

export interface NormalizedEpisodeQuestion {
  qid: string;
  section: 'TOPIC_MOCK_TEST' | 'ADDITIONAL_PRACTICE';
  difficulty: string;
  topic: string;
  classification: 'MODEL_QUESTION' | 'VERIFIED_PYQ';
  verificationStatus: string;
  q: { en: string; ta: string; hi: string };
  opts: string[];
  ans: string;
  ansText?: string;
  exp: { en: string; ta: string; hi: string };
  elim?: string[];
  source: string;
}

export interface NormalizedEpisodeImport {
  schemaVersion: string;
  sourceFormat: 'brag_native_v1' | 'academy_schema_v2';
  episodeId: string;
  courseIds: ('MTS' | 'POSTMAN' | 'PA' | 'IP' | 'GROUP B')[];
  subjectId: string;
  subjectName: string;
  topicId: string;
  topicName: string;
  chapterName?: string;
  titles: { en: string; ta: string; hi: string };
  description: string;
  requiredTier: 'free' | 'pro' | 'premium';
  contentVersion: string;
  updateKind: EpisodeUpdateKind;
  academicVerificationDate?: string;
  amendmentVerificationDate?: string;
  publicationStatus: 'DRAFT';
  ownerApprovalStatus: string;
  academicSources: string[];
  languages: Partial<Record<ContentLanguage, EpisodeLanguageBundle>>;
  shortsCount: number;
  thumbnailsCount: number;
  pdfsCount: number;
  subtitlesCount: number;
  questions: NormalizedEpisodeQuestion[];
}

export interface ValidationIssue {
  code: string;
  field: string;
  message: string;
}

export interface EpisodeValidationReport {
  isValidForDraftImport: boolean;
  isReadyForPublication: boolean;
  blockingErrors: ValidationIssue[];
  warnings: ValidationIssue[];
  summary: {
    episodeId: string;
    languagesPresent: ContentLanguage[];
    masterclassCount: number;
    shortsCount: number;
    thumbnailsCount: number;
    pdfsCount: number;
    subtitlesCount: number;
    distinctQuestions: number;
    topicMockTestCount: number;
    additionalPracticeCount: number;
    languageQuestionEntries: number;
    placeholderCount: number;
    ownerApprovalStatus: string;
  };
  normalized: NormalizedEpisodeImport | null;
}

const PLACEHOLDER_REGEX = /\b(placeholder|todo|tbd|lorem ipsum|dummy question)\b/i;

function matchPdfBundle(pdfs: string[], langCode: 'EN' | 'TA' | 'HI'): EpisodePdfBundle {
  const byLang = pdfs.filter((f) => f.toUpperCase().includes(`_${langCode}.PDF`));
  return {
    comprehensiveNotes: byLang.find((f) => f.toUpperCase().includes('01_COMPREHENSIVE')),
    quickRevisionShortcuts: byLang.find((f) => f.toUpperCase().includes('02_QUICK_REVISION')),
    practiceBankMockTest: byLang.find((f) => f.toUpperCase().includes('03_PRACTICE_BANK')),
    detailedAnswerExplanations: byLang.find((f) => f.toUpperCase().includes('04_DETAILED_ANSWER')),
  };
}

/**
 * Normalizes either BRAG Studio's native `A_EP001_WEBSITE_MODULE.json` or
 * Anjalkaran Academy's canonical `2.0.0` schema into a strict NormalizedEpisodeImport.
 */
export function normalizeEpisodeManifest(
  raw: any,
  overrides?: {
    courseIds?: ('MTS' | 'POSTMAN' | 'PA' | 'IP' | 'GROUP B')[];
    subjectName?: string;
    topicId?: string;
    topicName?: string;
    updateKind?: EpisodeUpdateKind;
  }
): NormalizedEpisodeImport {
  const isBragNative = Array.isArray(raw?.masterclasses) || typeof raw?.titles === 'object';
  const episodeId = String(raw?.episodeId || '').trim().toUpperCase();
  const titles = {
    en: String(raw?.titles?.en || raw?.title || '').trim(),
    ta: String(raw?.titles?.ta || raw?.titles?.en || raw?.title || '').trim(),
    hi: String(raw?.titles?.hi || raw?.titles?.en || raw?.title || '').trim(),
  };

  const courseIds =
    overrides?.courseIds?.length
      ? overrides.courseIds
      : Array.isArray(raw?.courseIds) && raw.courseIds.length
      ? raw.courseIds
      : Array.isArray(raw?.examCategories) && raw.examCategories.length
      ? raw.examCategories
      : ['MTS', 'POSTMAN', 'PA'];

  const subjectName = overrides?.subjectName || raw?.subjectName || 'Post Office Guide Part I';
  const topicId = overrides?.topicId || raw?.topicId || (episodeId === 'A-EP001' ? 'MTS-PA-S1-T1' : '');
  const topicName = overrides?.topicName || raw?.topicName || (episodeId === 'A-EP001' ? 'Organization of the Department' : titles.en);

  const rawChapters: any[] = Array.isArray(raw?.chapters) ? raw.chapters : [];
  const pdfList: string[] = Array.isArray(raw?.pdfs) ? raw.pdfs : [];
  const thumbList: string[] = Array.isArray(raw?.thumbnails) ? raw.thumbnails : [];

  const languages: Partial<Record<ContentLanguage, EpisodeLanguageBundle>> = {};
  const langMap: { code: 'EN' | 'TA' | 'HI'; key: ContentLanguage }[] = [
    { code: 'EN', key: 'English' },
    { code: 'TA', key: 'Tamil' },
    { code: 'HI', key: 'Hindi' },
  ];

  if (Array.isArray(raw?.masterclasses)) {
    for (const { code, key } of langMap) {
      const mc = raw.masterclasses.find((m: any) => String(m.lang || '').toUpperCase() === code);
      if (!mc) continue;
      const thumb = thumbList.find((t) => t.toUpperCase().includes(`MC_${code}`));
      const subtitle = `ANJALKARAN_${episodeId.replace(/-/g, '_')}_${code}.srt`;
      const langTimingList: any[] = Array.isArray(raw?.chapterTimestamps?.[code.toLowerCase()])
        ? raw.chapterTimestamps[code.toLowerCase()]
        : rawChapters;
      languages[key] = {
        videoFile: String(mc.file || ''),
        provider: 'cloudflare_stream',
        providerAssetId: `pending-${episodeId.toLowerCase()}-${code.toLowerCase()}`,
        durationSeconds: Math.round(Number(mc?.qa?.durationSec || 600)),
        thumbnailFile: thumb,
        subtitleFile: subtitle,
        chapters: langTimingList.map((c, idx) => ({
          id: String(c.id || `CH${String(idx + 1).padStart(2, '0')}`),
          label: String(c.title || c.label || `Chapter ${idx + 1}`),
          seconds: typeof c.seconds === 'number' ? c.seconds : -1,
        })),
        pdfs: matchPdfBundle(pdfList, code),
      };
    }
  } else if (raw?.languages && typeof raw.languages === 'object') {
    for (const { key } of langMap) {
      const l = raw.languages[key];
      if (!l) continue;
      languages[key] = {
        videoFile: String(l.videoFile || ''),
        provider: l.provider || 'cloudflare_stream',
        providerAssetId: String(l.providerAssetId || `pending-${episodeId.toLowerCase()}-${key.toLowerCase()}`),
        durationSeconds: Math.round(Number(l.durationSeconds || 600)),
        thumbnailFile: l.thumbnailFile,
        subtitleFile: l.subtitleFile,
        chapters: Array.isArray(l.chapters) ? l.chapters : [],
        pdfs: l.pdfs || {},
      };
    }
  } else if (raw?.assets && typeof raw.assets === 'object') {
    for (const { code, key } of langMap) {
      const a = raw.assets[code];
      if (!a) continue;
      languages[key] = {
        videoFile: String(a.file || a.assetId || ''),
        provider: a.provider || 'cloudflare_stream',
        providerAssetId: String(a.assetId || `pending-${episodeId.toLowerCase()}-${code.toLowerCase()}`),
        durationSeconds: Math.round(Number(a.durationSeconds || 600)),
        thumbnailFile: a.thumbnail,
        subtitleFile: a.captions,
        chapters: [],
        pdfs: {
          comprehensiveNotes: raw.assets?.PDF?.detailedNotes,
          quickRevisionShortcuts: raw.assets?.PDF?.revisionNotes,
        },
      };
    }
  }

  const rawQuestions: any[] = Array.isArray(raw?.questions)
    ? raw.questions
    : Array.isArray(raw?.questionBank?.questions)
    ? raw.questionBank.questions
    : [];

  const questions: NormalizedEpisodeQuestion[] = rawQuestions.map((q, idx) => {
    const qNum = idx + 1;
    const isMock =
      String(q.section || '').toUpperCase().includes('MOCK') ||
      (qNum <= 20 && rawQuestions.length >= 20);
    return {
      qid: String(q.qid || q.id || `Q${String(qNum).padStart(2, '0')}`),
      section: isMock ? 'TOPIC_MOCK_TEST' : 'ADDITIONAL_PRACTICE',
      difficulty: String(q.difficulty || 'Intermediate'),
      topic: String(q.topic || topicName),
      classification: q.classification === 'VERIFIED_PYQ' ? 'VERIFIED_PYQ' : 'MODEL_QUESTION',
      verificationStatus: String(q.verificationStatus || 'PENDING_REVIEW'),
      q: {
        en: String(q.q?.en || q.question || '').trim(),
        ta: String(q.q?.ta || '').trim(),
        hi: String(q.q?.hi || '').trim(),
      },
      opts: Array.isArray(q.opts) ? q.opts.map(String) : Array.isArray(q.options) ? q.options.map(String) : [],
      ans: String(q.ans || q.correctAnswer || '').trim(),
      ansText: q.ans_txt ? String(q.ans_txt) : undefined,
      exp: {
        en: typeof q.exp === 'string' ? q.exp : String(q.exp?.en || '').trim(),
        ta: typeof q.exp === 'object' ? String(q.exp?.ta || '').trim() : '',
        hi: typeof q.exp === 'object' ? String(q.exp?.hi || '').trim() : '',
      },
      elim: Array.isArray(q.elim) ? q.elim.map(String) : undefined,
      source: String(q.source || '').trim(),
    };
  });

  const sourcesSet = new Set<string>();
  if (Array.isArray(raw?.academicSources)) raw.academicSources.forEach((s: any) => sourcesSet.add(String(s)));
  if (raw?.officialReference) sourcesSet.add(String(raw.officialReference));
  questions.forEach((q) => {
    if (q.source) sourcesSet.add(q.source);
  });

  const pdfsCount = pdfList.length || Object.values(languages).reduce((acc, l) => acc + Object.values(l?.pdfs || {}).filter(Boolean).length, 0);
  const subtitlesCount = Object.values(languages).filter((l) => Boolean(l?.subtitleFile)).length;

  return {
    schemaVersion: String(raw?.schemaVersion || '2.0.0'),
    sourceFormat: isBragNative ? 'brag_native_v1' : 'academy_schema_v2',
    episodeId,
    courseIds,
    subjectId: String(raw?.subjectId || subjectName.toLowerCase().replace(/[^a-z0-9]+/g, '-')),
    subjectName,
    topicId,
    topicName,
    chapterName: raw?.chapterName || topicName,
    titles,
    description: String(raw?.description || titles.en),
    requiredTier: raw?.requiredTier || raw?.accessTier || 'premium',
    contentVersion: String(raw?.contentVersion || '1.0.0'),
    updateKind: overrides?.updateKind || raw?.updateKind || 'initial_import',
    academicVerificationDate: raw?.academicVerificationDate || new Date().toISOString().slice(0, 10),
    amendmentVerificationDate: raw?.amendmentVerificationDate || '2024-06-18',
    publicationStatus: 'DRAFT', // ALWAYS import initially as DRAFT
    ownerApprovalStatus: String(
      raw?.ownerApprovalStatus || raw?.publicationStatus || 'PENDING_FINAL_OWNER_PUBLICATION_APPROVAL'
    ),
    academicSources: Array.from(sourcesSet).slice(0, 20),
    languages,
    shortsCount: Array.isArray(raw?.shorts) ? raw.shorts.length : Number(raw?.assets?.SHORTS?.count || 0),
    thumbnailsCount: thumbList.length || Object.values(languages).filter((l) => Boolean(l?.thumbnailFile)).length,
    pdfsCount,
    subtitlesCount,
    questions,
  };
}

/**
 * Strict Stage 6 Episode Import Validator:
 * - Separates blockingErrors (prevent import) from warnings (allow DRAFT import, block direct publication).
 * - Checks duplicate episode IDs (idempotent update check), duplicate question IDs, placeholder text,
 *   trilingual parity, 4-option completeness, explanations, provenance, and owner approval gate.
 */
export function validateEpisodeImport(
  raw: any,
  existingEpisodeIds: string[] = [],
  overrides?: Parameters<typeof normalizeEpisodeManifest>[1]
): EpisodeValidationReport {
  const blockingErrors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  if (!raw || typeof raw !== 'object') {
    return {
      isValidForDraftImport: false,
      isReadyForPublication: false,
      blockingErrors: [{ code: 'INVALID_JSON', field: 'root', message: 'Manifest must be a valid JSON object.' }],
      warnings: [],
      summary: {
        episodeId: '',
        languagesPresent: [],
        masterclassCount: 0,
        shortsCount: 0,
        thumbnailsCount: 0,
        pdfsCount: 0,
        subtitlesCount: 0,
        distinctQuestions: 0,
        topicMockTestCount: 0,
        additionalPracticeCount: 0,
        languageQuestionEntries: 0,
        placeholderCount: 0,
        ownerApprovalStatus: 'UNKNOWN',
      },
      normalized: null,
    };
  }

  const normalized = normalizeEpisodeManifest(raw, overrides);
  const languagesPresent = Object.keys(normalized.languages) as ContentLanguage[];

  if (!normalized.episodeId || !/^[A-Z0-9-]+$/.test(normalized.episodeId)) {
    blockingErrors.push({ code: 'INVALID_EPISODE_ID', field: 'episodeId', message: 'Valid alphanumeric Episode ID (e.g. A-EP001) is required.' });
  }
  if (!normalized.titles.en) {
    blockingErrors.push({ code: 'MISSING_TITLE', field: 'titles.en', message: 'English episode title is required.' });
  }
  if (!normalized.topicId) {
    blockingErrors.push({ code: 'MISSING_TOPIC_ID', field: 'topicId', message: 'Select a valid Syllabus Topic before importing.' });
  }
  if (languagesPresent.length === 0) {
    blockingErrors.push({ code: 'NO_VIDEO_VARIANTS', field: 'languages', message: 'At least one language video variant is required.' });
  }

  // Duplicate Episode ID -> Warning for idempotent versioned update (never silently duplicates)
  const isDuplicateEpisode = existingEpisodeIds.some((id) => id.toUpperCase() === normalized.episodeId);
  if (isDuplicateEpisode && normalized.updateKind === 'initial_import') {
    warnings.push({
      code: 'EXISTING_EPISODE_IDEMPOTENT_UPDATE',
      field: 'episodeId',
      message: `Episode ${normalized.episodeId} already exists. Re-importing will update the existing DRAFT/versioned record idempotently without creating duplicates.`,
    });
  }

  // Trilingual parity checks
  for (const reqLang of ['English', 'Hindi', 'Tamil'] as ContentLanguage[]) {
    const bundle = normalized.languages[reqLang];
    if (!bundle) {
      warnings.push({
        code: 'MISSING_LANGUAGE_VARIANT',
        field: `languages.${reqLang}`,
        message: `${reqLang} masterclass variant is missing.`,
      });
    } else {
      if (!bundle.thumbnailFile) {
        warnings.push({ code: 'MISSING_THUMBNAIL', field: `languages.${reqLang}.thumbnailFile`, message: `${reqLang} thumbnail file reference missing.` });
      }
      if (!bundle.subtitleFile) {
        warnings.push({ code: 'MISSING_SUBTITLE', field: `languages.${reqLang}.subtitleFile`, message: `${reqLang} subtitle (.srt/.vtt) reference missing.` });
      }
      const unmappedChapters = bundle.chapters.filter((c) => c.seconds < 0);
      if (unmappedChapters.length > 0) {
        warnings.push({
          code: 'UNMAPPED_CHAPTER_TIMESTAMPS',
          field: `languages.${reqLang}.chapters`,
          message: `${unmappedChapters.length} chapter(s) in ${reqLang} lack language-specific start timestamps (do not assume identical timestamps across languages).`,
        });
      }
    }
  }

  // Question Bank completeness, duplicate IDs, placeholders & provenance
  const seenQids = new Set<string>();
  let placeholderCount = 0;
  let languageEntries = 0;
  let missingElimCount = 0;

  for (const q of normalized.questions) {
    if (seenQids.has(q.qid)) {
      blockingErrors.push({ code: 'DUPLICATE_QUESTION_ID', field: `questions.${q.qid}`, message: `Duplicate question ID ${q.qid} detected.` });
    }
    seenQids.add(q.qid);

    if (q.opts.length !== 4) {
      blockingErrors.push({ code: 'INVALID_OPTIONS', field: `questions.${q.qid}.opts`, message: `${q.qid} must have exactly 4 answer options.` });
    }
    if (!q.ans) {
      blockingErrors.push({ code: 'MISSING_ANSWER', field: `questions.${q.qid}.ans`, message: `${q.qid} is missing a correct answer.` });
    }
    if (!q.q.en || !q.q.ta || !q.q.hi) {
      warnings.push({ code: 'INCOMPLETE_TRANSLATION', field: `questions.${q.qid}.q`, message: `${q.qid} is missing one or more language prompts.` });
    } else {
      languageEntries += 3;
    }
    if (!q.exp.en) {
      blockingErrors.push({ code: 'MISSING_EXPLANATION', field: `questions.${q.qid}.exp`, message: `${q.qid} is missing a detailed explanation.` });
    }
    if (!q.source) {
      warnings.push({ code: 'MISSING_PROVENANCE', field: `questions.${q.qid}.source`, message: `${q.qid} is missing an academic source reference.` });
    }
    if (q.section === 'TOPIC_MOCK_TEST' && (!q.elim || q.elim.length < 4)) {
      missingElimCount++;
    }
    if (q.section === 'ADDITIONAL_PRACTICE' && (!q.exp.en || !q.exp.hi || !q.exp.ta)) {
      warnings.push({
        code: 'INCOMPLETE_PRACTICE_EXPLANATION',
        field: `questions.${q.qid}.exp`,
        message: `${q.qid} is missing full trilingual concept/distractor explanations.`,
      });
    }
    if (PLACEHOLDER_REGEX.test(JSON.stringify(q))) {
      placeholderCount++;
      blockingErrors.push({ code: 'PLACEHOLDER_DETECTED', field: `questions.${q.qid}`, message: `${q.qid} contains placeholder text and is rejected.` });
    }
  }

  if (missingElimCount > 0) {
    warnings.push({
      code: 'PARTIAL_OPTION_ELIMINATION',
      field: 'questions.elim',
      message: `${missingElimCount} question(s) have detailed explanations (exp) but no separate 4-option elimination array (elim).`,
    });
  }

  if (normalized.ownerApprovalStatus !== 'APPROVED_FOR_PUBLICATION') {
    warnings.push({
      code: 'OWNER_APPROVAL_PENDING',
      field: 'ownerApprovalStatus',
      message: `Owner publication approval status is "${normalized.ownerApprovalStatus}". Episode will be imported strictly as DRAFT.`,
    });
  }

  const topicMockTestCount = normalized.questions.filter((q) => q.section === 'TOPIC_MOCK_TEST').length;
  const additionalPracticeCount = normalized.questions.filter((q) => q.section === 'ADDITIONAL_PRACTICE').length;

  return {
    isValidForDraftImport: blockingErrors.length === 0,
    isReadyForPublication:
      blockingErrors.length === 0 &&
      normalized.ownerApprovalStatus === 'APPROVED_FOR_PUBLICATION' &&
      languagesPresent.length === 3 &&
      placeholderCount === 0,
    blockingErrors,
    warnings,
    summary: {
      episodeId: normalized.episodeId,
      languagesPresent,
      masterclassCount: languagesPresent.length,
      shortsCount: normalized.shortsCount,
      thumbnailsCount: normalized.thumbnailsCount,
      pdfsCount: normalized.pdfsCount,
      subtitlesCount: normalized.subtitlesCount,
      distinctQuestions: normalized.questions.length,
      topicMockTestCount,
      additionalPracticeCount,
      languageQuestionEntries: languageEntries,
      placeholderCount,
      ownerApprovalStatus: normalized.ownerApprovalStatus,
    },
    normalized,
  };
}

/**
 * Converts a validated NormalizedEpisodeImport into a Firestore-safe AcademyLesson DRAFT document.
 * Strips all undefined fields so Firestore setDoc() never fails.
 */
export function buildFirestoreDraftLesson(
  imp: NormalizedEpisodeImport,
  existingLesson?: AcademyLesson | null
): Record<string, any> {
  const nowIso = new Date().toISOString();
  const variants: Record<string, any> = {};
  for (const [lang, bundle] of Object.entries(imp.languages)) {
    if (!bundle) continue;
    variants[lang] = {
      language: lang,
      provider: bundle.provider,
      providerAssetId: bundle.providerAssetId,
      durationSeconds: bundle.durationSeconds,
      chapters: bundle.chapters.filter((c) => c.seconds >= 0),
      subtitleFile: bundle.subtitleFile || null,
      thumbnailFile: bundle.thumbnailFile || null,
      pdfs: bundle.pdfs,
      status: 'DRAFT',
    };
  }

  const docId = existingLesson?.id || `lesson-${imp.episodeId.toLowerCase()}`;
  const versionHistory = Array.isArray((existingLesson as any)?.versionHistory)
    ? [...(existingLesson as any).versionHistory]
    : [];
  versionHistory.push({
    version: imp.contentVersion,
    updateKind: imp.updateKind,
    importedAt: nowIso,
    status: 'DRAFT',
    ownerApprovalStatus: imp.ownerApprovalStatus,
  });

  const payload = {
    id: docId,
    episodeId: imp.episodeId,
    title: imp.titles.en,
    localizedTitles: imp.titles,
    description: imp.description,
    examCategories: imp.courseIds,
    subjectName: imp.subjectName,
    chapterName: imp.chapterName || imp.topicName,
    topicId: imp.topicId,
    topicName: imp.topicName,
    accessTier: imp.requiredTier === 'free' ? 'free' : 'premium',
    permittedPlans:
      imp.requiredTier === 'free'
        ? []
        : ['premium_30d', 'premium_90d', 'premium_180d', 'premium_365d'],
    variants,
    officialReference: imp.academicSources.slice(0, 3).join(' | '),
    academicSources: imp.academicSources,
    contentVersion: imp.contentVersion,
    updateKind: imp.updateKind,
    academicVerificationDate: imp.academicVerificationDate || null,
    amendmentVerificationDate: imp.amendmentVerificationDate || null,
    ownerApprovalStatus: imp.ownerApprovalStatus,
    questionBankSummary: {
      totalDistinctQuestions: imp.questions.length,
      topicMockTestCount: imp.questions.filter((q) => q.section === 'TOPIC_MOCK_TEST').length,
      additionalPracticeCount: imp.questions.filter((q) => q.section === 'ADDITIONAL_PRACTICE').length,
    },
    shortsCount: imp.shortsCount,
    pdfsCount: imp.pdfsCount,
    status: 'DRAFT',
    versionHistory,
    createdAt: existingLesson?.createdAt || nowIso,
    updatedAt: nowIso,
  };

  return JSON.parse(JSON.stringify(payload));
}
