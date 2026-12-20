"use client";

import React, { useEffect, useMemo, useState } from "react";
import { collection, getDocs, query, where } from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase";
import { ReasoningSvgDiagram } from "@/lib/reasoning/svg-renderer";
import { generateFull1000ReasoningBank } from "@/lib/reasoning/full-bank-generator";
import type { ReasoningDifficulty, ReasoningExamCode, ReasoningQuestionV2 } from "@/lib/reasoning/schema";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Lightbulb,
  ShieldCheck,
  Sparkles,
  BookOpen,
  Loader2,
} from "lucide-react";

type LangCode = "en" | "ta" | "hi";

const UI_TEXT: Record<
  LangCode,
  {
    title: string;
    subtitle: string;
    allTopics: string;
    allExams: string;
    allLevels: string;
    questionOf: (i: number, total: number) => string;
    correct: string;
    incorrect: string;
    solutionTitle: string;
    stepsTitle: string;
    shortcutTitle: string;
    wrongAnalysisTitle: string;
    prev: string;
    next: string;
    reset: string;
    scoreLabel: string;
    verifiedBadge: string;
  }
> = {
  en: {
    title: "Reasoning & Analytical Ability",
    subtitle: "Structured Non-Verbal SVG & Analytical Practice (PA/SA & IP Syllabus)",
    allTopics: "All Topics",
    allExams: "All Exams",
    allLevels: "All Levels",
    questionOf: (i, t) => `Question ${i} of ${t}`,
    correct: "Correct Answer!",
    incorrect: "Not quite right — review the visual solution below.",
    solutionTitle: "Detailed Visual Solution",
    stepsTitle: "Step-by-Step Explanation",
    shortcutTitle: "Exam Shortcut",
    wrongAnalysisTitle: "Why Other Options Are Incorrect",
    prev: "Previous",
    next: "Next",
    reset: "Reset",
    scoreLabel: "Score",
    verifiedBadge: "Independently Verified",
  },
  ta: {
    title: "தர்க்க அறிவு & பகுப்பாய்வு திறன்",
    subtitle: "பட வடிவ SVG & தர்க்கவியல் பயிற்சி (PA/SA & IP பாடத்திட்டம்)",
    allTopics: "அனைத்து தலைப்புகள்",
    allExams: "அனைத்து தேர்வுகள்",
    allLevels: "அனைத்து நிலைகள்",
    questionOf: (i, t) => `வினா ${i} / ${t}`,
    correct: "சரியான விடை!",
    incorrect: "தவறான விடை — கீழே உள்ள காட்சி விளக்கத்தைப் பாருங்கள்.",
    solutionTitle: "விரிவான காட்சித் தீர்வு",
    stepsTitle: "படிப்படியான விளக்கம்",
    shortcutTitle: "தேர்வு குறுக்குவழி",
    wrongAnalysisTitle: "மற்ற விருப்பங்கள் ஏன் தவறானவை",
    prev: "முந்தையது",
    next: "அடுத்தது",
    reset: "மீட்டமை",
    scoreLabel: "மதிப்பெண்",
    verifiedBadge: "தனித்து சரிபார்க்கப்பட்டது",
  },
  hi: {
    title: "तर्कशक्ति एवं विश्लेषणात्मक योग्यता",
    subtitle: "संरचित नॉन-वर्बल SVG और विश्लेषणात्मक अभ्यास (PA/SA एवं IP पाठ्यक्रम)",
    allTopics: "सभी विषय",
    allExams: "सभी परीक्षाएँ",
    allLevels: "सभी स्तर",
    questionOf: (i, t) => `प्रश्न ${i} / ${t}`,
    correct: "सही उत्तर!",
    incorrect: "गलत उत्तर — नीचे दिया गया दृश्य समाधान देखें।",
    solutionTitle: "विस्तृत दृश्य समाधान",
    stepsTitle: "चरण-दर-चरण व्याख्या",
    shortcutTitle: "परीक्षा शॉर्टकट",
    wrongAnalysisTitle: "अन्य विकल्प गलत क्यों हैं",
    prev: "पिछला",
    next: "अगला",
    reset: "रीसेट",
    scoreLabel: "स्कोर",
    verifiedBadge: "स्वतंत्र रूप से सत्यापित",
  },
};

export default function ReasoningTestPage() {
  const [questions, setQuestions] = useState<ReasoningQuestionV2[]>([]);
  const [loading, setLoading] = useState(true);
  const [lang, setLang] = useState<LangCode>("en");
  const [selectedTopic, setSelectedTopic] = useState<string>("ALL");
  const [selectedExam, setSelectedExam] = useState<string>("ALL");
  const [selectedDiff, setSelectedDiff] = useState<string>("ALL");

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, "A" | "B" | "C" | "D">>({});

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const db = getFirebaseDb();
        if (!db) throw new Error("Firestore not initialized");
        const q = query(collection(db, "reasoningV2"), where("status", "==", "PUBLISHED"));
        const snap = await getDocs(q);
        const docs = snap.docs
          .map((d) => ({ ...(d.data() as ReasoningQuestionV2), id: d.id }))
          .sort((a, b) => a.id.localeCompare(b.id));
        if (active) {
          setQuestions(docs.length > 0 ? docs : generateFull1000ReasoningBank());
        }
      } catch {
        if (active) setQuestions(generateFull1000ReasoningBank());
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const topics = useMemo(() => {
    const set = new Set(questions.map((q) => q.topic));
    return Array.from(set);
  }, [questions]);

  const filtered = useMemo(() => {
    return questions.filter((q) => {
      if (selectedTopic !== "ALL" && q.topic !== selectedTopic) return false;
      if (selectedExam !== "ALL" && !q.examCategories.includes(selectedExam as ReasoningExamCode)) return false;
      if (selectedDiff !== "ALL" && q.difficulty !== (selectedDiff as ReasoningDifficulty)) return false;
      return true;
    });
  }, [questions, selectedTopic, selectedExam, selectedDiff]);

  useEffect(() => {
    setCurrentIdx(0);
  }, [selectedTopic, selectedExam, selectedDiff]);

  const currentQ = filtered[currentIdx] || null;
  const selectedOpt = currentQ ? answers[currentQ.id] : undefined;
  const isAnswered = Boolean(selectedOpt);
  const isCorrect = currentQ ? selectedOpt === currentQ.correctOptionId : false;

  const stats = useMemo(() => {
    let attempted = 0;
    let correct = 0;
    for (const q of filtered) {
      if (answers[q.id]) {
        attempted++;
        if (answers[q.id] === q.correctOptionId) correct++;
      }
    }
    return { attempted, correct };
  }, [filtered, answers]);

  const t = UI_TEXT[lang];

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto py-16 flex flex-col items-center justify-center gap-3 text-slate-600">
        <Loader2 className="h-7 w-7 animate-spin text-[#D62927]" />
        <p className="text-sm font-medium">Loading verified Reasoning Question Bank...</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-4 pb-10 px-1 sm:px-0">
      {/* Compact Header & Language Switcher */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-[#0F172A] leading-tight">{t.title}</h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">{t.subtitle}</p>
          </div>
          <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 self-start sm:self-auto shrink-0">
            {(
              [
                { code: "en", label: "English" },
                { code: "ta", label: "தமிழ்" },
                { code: "hi", label: "हिन्दी" },
              ] as const
            ).map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => setLang(item.code)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors min-h-[34px] ${
                  lang === item.code ? "bg-[#D62927] text-white shadow-sm" : "text-slate-700 hover:text-[#0F172A]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Clean Filter Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
          <select
            aria-label="Filter by topic"
            value={selectedTopic}
            onChange={(e) => setSelectedTopic(e.target.value)}
            className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs sm:text-sm font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#D62927]/30"
          >
            <option value="ALL">
              {t.allTopics} ({questions.length})
            </option>
            {topics.map((topic) => (
              <option key={topic} value={topic}>
                {topic} ({questions.filter((q) => q.topic === topic).length})
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by exam"
            value={selectedExam}
            onChange={(e) => setSelectedExam(e.target.value)}
            className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs sm:text-sm font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#D62927]/30"
          >
            <option value="ALL">{t.allExams}</option>
            <option value="PA">PA / SA (Paper I Part B)</option>
            <option value="IP">Inspector Posts (IP)</option>
            <option value="GROUP B">PS Group B</option>
          </select>

          <select
            aria-label="Filter by difficulty"
            value={selectedDiff}
            onChange={(e) => setSelectedDiff(e.target.value)}
            className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs sm:text-sm font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#D62927]/30"
          >
            <option value="ALL">{t.allLevels}</option>
            <option value="EASY">Easy</option>
            <option value="MEDIUM">Medium</option>
            <option value="HARD">Hard</option>
          </select>
        </div>

        {/* Progress & Score Strip */}
        <div className="flex items-center justify-between text-xs text-slate-600 pt-1 border-t border-slate-100">
          <span className="font-semibold text-[#0F172A]">
            {filtered.length > 0 ? t.questionOf(currentIdx + 1, filtered.length) : "0 questions"}
          </span>
          <div className="flex items-center gap-3">
            <span className="font-semibold text-[#15803D]">
              {t.scoreLabel}: {stats.correct}/{stats.attempted}
            </span>
            {stats.attempted > 0 && (
              <button
                type="button"
                onClick={() => setAnswers({})}
                className="inline-flex items-center gap-1 text-slate-500 hover:text-[#D62927] font-medium"
              >
                <RotateCcw className="h-3.5 w-3.5" /> {t.reset}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Active Question Card */}
      {!currentQ ? (
        <Card className="border-slate-200 bg-white">
          <CardContent className="py-12 text-center text-slate-500 text-sm">
            No reasoning questions match the selected filters. Reset filters to view all {questions.length} verified questions.
          </CardContent>
        </Card>
      ) : (
        <Card className="border-slate-200 bg-white shadow-sm overflow-hidden">
          <CardContent className="p-4 sm:p-6 space-y-5">
            {/* Metadata Badges */}
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-[#0F172A] text-white hover:bg-[#0F172A] text-[11px] font-semibold">
                {currentQ.topic}
              </Badge>
              <Badge variant="outline" className="text-[11px] font-semibold border-slate-300 text-slate-700">
                {currentQ.difficulty}
              </Badge>
              <Badge variant="outline" className="text-[11px] font-medium border-emerald-200 bg-emerald-50 text-[#15803D]">
                <ShieldCheck className="h-3 w-3 mr-1" /> {t.verifiedBadge}
              </Badge>
              <span className="ml-auto text-[11px] font-mono text-slate-400">{currentQ.id}</span>
            </div>

            {/* Question Stem */}
            <p className="text-sm sm:text-base font-semibold text-[#0F172A] leading-relaxed">
              {currentQ.question[lang]}
            </p>

            {/* Primary Question SVG Diagram */}
            {currentQ.questionDiagram && (
              <div className="w-full rounded-xl bg-slate-50 border border-slate-200 p-3 sm:p-4 flex items-center justify-center overflow-hidden">
                <div className="w-full max-w-[460px]">
                  <ReasoningSvgDiagram spec={currentQ.questionDiagram} />
                </div>
              </div>
            )}

            {/* Options Grid: 2x2 for Pictorial SVG Options, Stacked for Text Options */}
            <div
              className={
                currentQ.questionType === "PICTORIAL_2X2"
                  ? "grid grid-cols-2 gap-3"
                  : "grid grid-cols-1 gap-2.5"
              }
            >
              {currentQ.options.map((opt) => {
                const isPicked = selectedOpt === opt.id;
                const isRight = opt.id === currentQ.correctOptionId;
                let borderClass = "border-slate-200 bg-white hover:border-slate-400";
                let badgeClass = "bg-slate-100 text-[#0F172A]";

                if (isAnswered) {
                  if (isRight) {
                    borderClass = "border-[#15803D] bg-emerald-50/70 ring-1 ring-[#15803D]";
                    badgeClass = "bg-[#15803D] text-white";
                  } else if (isPicked && !isRight) {
                    borderClass = "border-[#D62927] bg-red-50/70 ring-1 ring-[#D62927]";
                    badgeClass = "bg-[#D62927] text-white";
                  } else {
                    borderClass = "border-slate-200 bg-white opacity-75";
                  }
                }

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isAnswered}
                    onClick={() => setAnswers((prev) => ({ ...prev, [currentQ.id]: opt.id }))}
                    className={`relative rounded-xl border-2 p-3 text-left transition-all min-h-[52px] flex ${
                      currentQ.questionType === "PICTORIAL_2X2"
                        ? "flex-col items-center justify-center gap-2"
                        : "items-center gap-3"
                    } ${borderClass}`}
                  >
                    <span
                      className={`inline-flex items-center justify-center h-7 w-7 rounded-full text-xs font-bold shrink-0 ${
                        currentQ.questionType === "PICTORIAL_2X2" ? "self-start" : ""
                      } ${badgeClass}`}
                    >
                      {opt.id}
                    </span>

                    {opt.diagram ? (
                      <div className="w-full max-w-[120px] sm:max-w-[140px] mx-auto">
                        <ReasoningSvgDiagram spec={opt.diagram} />
                      </div>
                    ) : (
                      <span className="text-sm sm:text-base font-medium text-[#0F172A] flex-1">
                        {opt.text?.[lang] || opt.text?.en}
                      </span>
                    )}

                    {isAnswered && isRight && (
                      <CheckCircle2 className="h-5 w-5 text-[#15803D] absolute top-2.5 right-2.5 shrink-0" />
                    )}
                    {isAnswered && isPicked && !isRight && (
                      <XCircle className="h-5 w-5 text-[#D62927] absolute top-2.5 right-2.5 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Detailed Visual Solution Panel (Revealed Immediately in Practice Mode) */}
            {isAnswered && (
              <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 sm:p-5 space-y-4">
                <div
                  className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                    isCorrect
                      ? "bg-emerald-100/80 text-[#15803D] border border-emerald-200"
                      : "bg-red-100/80 text-[#D62927] border border-red-200"
                  }`}
                >
                  {isCorrect ? <CheckCircle2 className="h-5 w-5 shrink-0" /> : <XCircle className="h-5 w-5 shrink-0" />}
                  <span>
                    {isCorrect ? t.correct : t.incorrect} (Option {currentQ.correctOptionId})
                  </span>
                </div>

                {/* Annotated Solution SVG Diagram */}
                {currentQ.solutionDiagram && (
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-[#15803D]" /> {t.solutionTitle}
                    </h3>
                    <div className="rounded-xl bg-white border border-emerald-200 p-3 flex items-center justify-center">
                      <div className="w-full max-w-[440px]">
                        <ReasoningSvgDiagram spec={currentQ.solutionDiagram} />
                      </div>
                    </div>
                  </div>
                )}

                {/* Summary Explanation */}
                <p className="text-sm text-[#0F172A] leading-relaxed">{currentQ.explanation[lang]}</p>

                {/* Step-by-Step Breakdown */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">{t.stepsTitle}</h4>
                  <ol className="space-y-1.5">
                    {currentQ.solutionSteps.map((step, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-800">
                        <span className="inline-flex items-center justify-center h-5 w-5 rounded-full bg-[#0F172A] text-white text-[11px] font-bold shrink-0 mt-0.5">
                          {i + 1}
                        </span>
                        <span className="leading-relaxed">{step[lang]}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Exam Shortcut */}
                {currentQ.shortcut && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-start gap-2.5">
                    <Lightbulb className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                    <div className="text-xs sm:text-sm text-amber-950">
                      <span className="font-bold">{t.shortcutTitle}: </span>
                      {currentQ.shortcut[lang]}
                    </div>
                  </div>
                )}

                {/* Incorrect Option Analysis */}
                <div className="text-xs text-slate-600 bg-white rounded-xl border border-slate-200 p-3">
                  <span className="font-semibold text-[#0F172A]">{t.wrongAnalysisTitle}: </span>
                  {currentQ.incorrectOptionAnalysis[lang]}
                </div>

                {/* Official Syllabus Source Reference */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <BookOpen className="h-3.5 w-3.5" /> {currentQ.sourceReference}
                  </span>
                  <span className="font-mono">{currentQ.provenance}</span>
                </div>
              </div>
            )}

            {/* Navigation Footer */}
            <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="min-h-[44px] px-4 rounded-xl"
              >
                <ChevronLeft className="h-4 w-4 mr-1" /> {t.prev}
              </Button>

              <span className="text-xs font-semibold text-slate-500">
                {currentIdx + 1} / {filtered.length}
              </span>

              <Button
                type="button"
                disabled={currentIdx >= filtered.length - 1}
                onClick={() => setCurrentIdx((i) => Math.min(filtered.length - 1, i + 1))}
                className="min-h-[44px] px-5 rounded-xl bg-[#D62927] hover:bg-[#B91C1C] text-white"
              >
                {t.next} <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
