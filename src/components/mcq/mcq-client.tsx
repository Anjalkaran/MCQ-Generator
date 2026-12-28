
"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  RadioGroup,
  RadioGroupItem,
} from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import type { MCQData, MCQHistory, MCQ } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";
import { Clock, PlusCircle, Loader2, CheckCircle, XCircle, Lightbulb, Save, Flag, Grid, RotateCcw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { getGeneratedQuiz, saveMCQHistory } from "@/lib/firestore";
import { getFirebaseAuth } from "@/lib/firebase";
import type { User } from "firebase/auth";
import { cn } from "@/lib/utils";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { BookmarkButton } from "@/components/dashboard/bookmark-button";
import { MCQCommentDialog } from "@/components/dashboard/mcq-comment-dialog";
import { 
  AlertDialog, 
  AlertDialogAction, 
  AlertDialogCancel, 
  AlertDialogContent, 
  AlertDialogDescription, 
  AlertDialogFooter, 
  AlertDialogHeader, 
  AlertDialogTitle 
} from "@/components/ui/alert-dialog";


interface MCQClientProps {
  topicId: string;
}

const formatTime = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes.toString().padStart(2, "0")}:${remainingSeconds.toString().padStart(2, "0")}`;
};

const TIME_EXTENSION_SECONDS = 60;
const MAX_TIME_EXTENSIONS = 1;

// Helper function to normalize answer strings for comparison
const normalizeAnswer = (answer: string | undefined): string => {
    if (!answer) return "";
    return answer.trim().toLowerCase();
};

export function MCQClient({ topicId }: MCQClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [quizData, setQuizData] = useState<MCQData | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<{ [key: number]: string }>({});
  const [displayLang, setDisplayLang] = useState<'en' | 'ta' | 'hi'>('en');
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [isClient, setIsClient] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [timeExtensionsUsed, setTimeExtensionsUsed] = useState(0);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [showResumeDialog, setShowResumeDialog] = useState(false);
  const [savedSession, setSavedSession] = useState<any>(null);
  const [markedForReview, setMarkedForReview] = useState<Record<number, boolean>>({});
  const [showNavigator, setShowNavigator] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const quizStartTimeRef = useRef<number | null>(null);

  const SESSION_KEY = `quiz-session-${topicId}`;

  useEffect(() => {
    const auth = getFirebaseAuth();
    if(auth) {
        const unsubscribe = auth.onAuthStateChanged(user => {
            setCurrentUser(user);
        });
        return () => unsubscribe();
    }
  }, []);

  const handleFinish = useCallback(async () => {
    if (timerRef.current) {
        clearInterval(timerRef.current);
    }

    if (!currentUser || !quizData || quizStartTimeRef.current === null) {
      toast({ title: "Error", description: "Could not submit results. User or quiz data is missing.", variant: "destructive" });
      return;
    }
    
    setIsSubmitting(true);
    
    try {
        localStorage.removeItem(SESSION_KEY);
        const durationInSeconds = Math.round((Date.now() - quizStartTimeRef.current) / 1000);

        const score = quizData.mcqs.reduce((acc, mcq, index) => {
             const userAnswer = selectedAnswers[index];
             const isCorrect = normalizeAnswer(userAnswer) === normalizeAnswer(mcq.correctAnswer);
             return isCorrect ? acc + 1 : acc;
        }, 0);

        const historyPayload: Omit<MCQHistory, 'id'> = {
            userId: currentUser.uid,
            topicId: quizData.topic.id,
            topicTitle: quizData.topic.title,
            score: score,
            totalQuestions: quizData.mcqs.length,
            questions: quizData.mcqs.map(mcq => mcq.question),
            userAnswers: selectedAnswers,
            isMockTest: quizData.isMockTest || false,
            liveTestId: quizData.liveTestId,
            weeklyTestId: quizData.weeklyTestId,
            questionPaperId: quizData.questionPaperId, // Include question paper ID
            durationInSeconds: durationInSeconds,
            takenAt: new Date(),
            language: quizData.language || 'English',
        };
        
        // Save directly to Firestore
        const historyId = await saveMCQHistory(historyPayload);
        
        // Pass a minimal reference to the results page
        localStorage.setItem(`quizResults-${topicId}`, JSON.stringify({ historyId }));

        router.push(`/quiz/${topicId}/results`);

    } catch(error: any) {
        console.error("Error saving exam results:", error);
        toast({ title: "Submission Error", description: "There was an issue saving your results. Please try again or contact support.", variant: "destructive" });
        setIsSubmitting(false);
    }
  }, [quizData, selectedAnswers, router, topicId, currentUser, toast, SESSION_KEY]);

  useEffect(() => {
    setIsClient(true);
    const fetchQuizData = async () => {
        const firestoreQuiz = await getGeneratedQuiz(topicId);
        if (firestoreQuiz) {
            setQuizData(firestoreQuiz);
            
            // Check for saved session
            const localSession = localStorage.getItem(SESSION_KEY);
            if (localSession) {
                try {
                    const parsed = JSON.parse(localSession);
                    setSavedSession(parsed);
                    setShowResumeDialog(true);
                } catch (e) {
                    console.error("Error parsing saved session:", e);
                }
            } else {
                if (firestoreQuiz.timeLimit) {
                    setTimeLeft(firestoreQuiz.timeLimit);
                }
                quizStartTimeRef.current = Date.now();
            }
        } else {
            toast({ title: "Error", description: "Quiz not found. It may have expired.", variant: "destructive" });
            router.push('/dashboard');
        }
    };

    fetchQuizData();
  }, [topicId, router, toast, SESSION_KEY]);
  
  useEffect(() => {
    if (timeLeft === 0) {
      localStorage.removeItem(SESSION_KEY);
      toast({
        title: "Time's Up!",
        description: "Your exam has been automatically submitted.",
      });
      handleFinish();
      return;
    }

    if (timeLeft === null || timeLeft < 0 || showResumeDialog) {
      return;
    }

    timerRef.current = setInterval(() => {
        setTimeLeft((prevTime) => (prevTime !== null ? prevTime - 1 : null));
    }, 1000);

    return () => {
        if (timerRef.current) {
            clearInterval(timerRef.current);
        }
    };
}, [timeLeft, handleFinish, toast, SESSION_KEY, showResumeDialog]);

  const isFormalExam = Boolean(quizData?.isMockTest || quizData?.liveTestId || quizData?.weeklyTestId);

  useEffect(() => {
    if (!isFormalExam || isSubmitting) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isFormalExam, isSubmitting]);

  const handleExtendTime = () => {
    if (timeLeft !== null && timeExtensionsUsed < MAX_TIME_EXTENSIONS) {
      setTimeLeft(timeLeft + TIME_EXTENSION_SECONDS);
      setTimeExtensionsUsed(timeExtensionsUsed + 1);
      toast({
        title: "Time Extended!",
        description: `You've been given an extra ${TIME_EXTENSION_SECONDS} seconds.`,
      });
    }
  };

  const handleSaveAndExit = () => {
    const sessionData = {
        currentQuestionIndex,
        selectedAnswers,
        timeLeft,
        timeExtensionsUsed,
        startTime: quizStartTimeRef.current,
        timestamp: Date.now()
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
    toast({
        title: "Progress Saved",
        description: "Your exam session has been saved. You can resume later.",
    });
    router.push('/dashboard');
  };

  const resumeSession = () => {
    if (savedSession) {
        setCurrentQuestionIndex(savedSession.currentQuestionIndex);
        setSelectedAnswers(savedSession.selectedAnswers);
        setTimeLeft(savedSession.timeLeft);
        setTimeExtensionsUsed(savedSession.timeExtensionsUsed);
        
        // Adjust start time to account for elapsed time if needed
        // For simplicity, we'll just set it to now, which might reset the total duration slightly
        // but keeps the countdown accurate.
        quizStartTimeRef.current = Date.now(); 
    }
    setShowResumeDialog(false);
  };

  const startNewSession = () => {
    localStorage.removeItem(SESSION_KEY);
    if (quizData?.timeLimit) {
        setTimeLeft(quizData.timeLimit);
    }
    quizStartTimeRef.current = Date.now();
    setShowResumeDialog(false);
  };


  if (!isClient || !quizData) {
    return (
      <Card className="w-full shadow-lg">
        <CardHeader>
          <Skeleton className="h-8 w-3/4 mb-2" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-full mt-2" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-6 w-full mb-6" />
          <div className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </CardContent>
      </Card>
    );
  }

  const { topic, mcqs: quizMcqs } = quizData;
  const currentQuestion = quizMcqs[currentQuestionIndex];
  const progress = ((currentQuestionIndex + 1) / quizMcqs.length) * 100;
  const isLastQuestion = currentQuestionIndex === quizMcqs.length - 1;
  const isFirstQuestion = currentQuestionIndex === 0;

  const handleNext = () => {
    if (!isLastQuestion) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    }
  };
  
  const handlePrevious = () => {
    if (!isFirstQuestion) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
    }
  }

  const handleAnswerSelect = (value: string) => {
    // In Practice Mode lock after first reveal; in Formal Mock Exam students can freely change answers
    if (!isFormalExam && selectedAnswers[currentQuestionIndex]) return;

    setSelectedAnswers({
      ...selectedAnswers,
      [currentQuestionIndex]: value,
    });
  };
  
  const userAnswer = selectedAnswers[currentQuestionIndex];
  const isQuestionAnswered = !!userAnswer;
  const isArithmeticQuestion = quizData.isMockTest && currentQuestion.topic?.toLowerCase().includes('arithmetic');
  const explanationLabel = isArithmeticQuestion ? "View Solution" : "View Explanation";

  // Strict Examination Mode Separation:
  // Formal Mock / Live / Weekly Exams NEVER disclose correct answers or explanations before final submission.
  const revealFeedback = !isFormalExam && isQuestionAnswered;
  const answeredCount = Object.keys(selectedAnswers).length;

  const toggleMarkForReview = () => {
    setMarkedForReview((prev) => ({ ...prev, [currentQuestionIndex]: !prev[currentQuestionIndex] }));
  };

  const clearCurrentResponse = () => {
    setSelectedAnswers((prev) => {
      const next = { ...prev };
      delete next[currentQuestionIndex];
      return next;
    });
  };

  const localizedVariant =
    displayLang !== 'en' ? (currentQuestion as any)?.translations?.[displayLang] : null;
  const hasTranslatedQuestion = Boolean(localizedVariant?.question);
  const displayQuestionHtml = localizedVariant?.question || currentQuestion.question;
  const displayOptions: string[] =
    Array.isArray(localizedVariant?.options) && localizedVariant.options.length === currentQuestion.options.length
      ? localizedVariant.options
      : currentQuestion.options;
  const displaySolutionHtml = localizedVariant?.solution || currentQuestion.solution;

  const uiLabels = {
    en: {
      mode: isFormalExam ? 'Formal Mock Exam' : 'Practice Mode',
      qOf: `Question ${currentQuestionIndex + 1} of ${quizMcqs.length}`,
      navigator: 'Navigator',
      explanation: isArithmeticQuestion ? 'View Solution' : 'View Explanation',
      prev: 'Previous',
      next: 'Next',
      finish: isFormalExam ? 'Submit Exam' : 'Finish Practice',
      fallback: '',
    },
    ta: {
      mode: isFormalExam ? 'முழு மாதிரித் தேர்வு' : 'பயிற்சி முறை',
      qOf: `கேள்வி ${currentQuestionIndex + 1} / ${quizMcqs.length}`,
      navigator: 'வழிகாட்டி',
      explanation: isArithmeticQuestion ? 'தீர்வைக் காண்க' : 'விளக்கத்தைக் காண்க',
      prev: 'முந்தைய',
      next: 'அடுத்து',
      finish: isFormalExam ? 'தேர்வை சமர்ப்பி' : 'பயிற்சியை முடி',
      fallback: 'தமிழ் மொழிபெயர்ப்பு இல்லை — ஆங்கிலம் காட்டப்படுகிறது',
    },
    hi: {
      mode: isFormalExam ? 'मॉक परीक्षा' : 'अभ्यास मोड',
      qOf: `प्रश्न ${currentQuestionIndex + 1} / ${quizMcqs.length}`,
      navigator: 'नेविगेटर',
      explanation: isArithmeticQuestion ? 'हल देखें' : 'व्याख्या देखें',
      prev: 'पिछला',
      next: 'अगला',
      finish: isFormalExam ? 'परीक्षा जमा करें' : 'अभ्यास समाप्त करें',
      fallback: 'हिंदी अनुवाद उपलब्ध नहीं — अंग्रेजी प्रदर्शित है',
    },
  }[displayLang];

  return (
    <Card className="w-full shadow-sm border-slate-200 bg-white">
      <CardHeader className="space-y-3 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Badge
              variant="secondary"
              className={cn(
                'text-[11px] font-bold shrink-0',
                isFormalExam
                  ? 'bg-[#0F172A] text-white'
                  : 'bg-emerald-50 text-[#15803D] border border-emerald-200'
              )}
            >
              {uiLabels.mode}
            </Badge>
            <span className="text-xs sm:text-sm font-semibold text-slate-600 whitespace-nowrap">
              {uiLabels.qOf}
            </span>
          </div>

          {timeLeft !== null && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FCE8E9] text-[#D62927] font-mono text-sm font-bold whitespace-nowrap shrink-0">
              <Clock className="h-4 w-4 shrink-0" />
              <span>{formatTime(timeLeft)}</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-lg sm:text-xl font-bold text-[#0F172A] leading-snug">
            {topic.title}
          </CardTitle>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs" role="group" aria-label="Question Language">
              {(['en', 'ta', 'hi'] as const).map((langCode) => (
                <button
                  key={langCode}
                  type="button"
                  onClick={() => setDisplayLang(langCode)}
                  className={cn(
                    'px-2 py-1 rounded-md font-semibold transition-colors',
                    displayLang === langCode
                      ? 'bg-[#D62927] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  {langCode === 'en' ? 'EN' : langCode === 'ta' ? 'தமிழ்' : 'हिंदी'}
                </button>
              ))}
            </div>
            <BookmarkButton mcq={currentQuestion} topicId={topicId} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowNavigator((v) => !v)}
              className="min-h-[36px] text-xs gap-1.5"
            >
              <Grid className="h-3.5 w-3.5" />
              <span>{uiLabels.navigator}</span>
            </Button>
            {timeLeft !== null && (
              <Button
                variant="outline"
                size="sm"
                className="min-h-[36px] text-xs gap-1.5"
                onClick={handleSaveAndExit}
              >
                <Save className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Save &amp; Exit</span>
              </Button>
            )}
          </div>
        </div>

        {showNavigator && (
          <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span className="font-semibold text-[#0F172A]">Question Navigator</span>
              <span>Answered: {answeredCount}/{quizMcqs.length}</span>
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
              {quizMcqs.map((_, idx) => {
                const isAnswered = Boolean(selectedAnswers[idx]);
                const isMarked = Boolean(markedForReview[idx]);
                const isCurrent = idx === currentQuestionIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setCurrentQuestionIndex(idx);
                      setShowNavigator(false);
                    }}
                    className={cn(
                      'h-9 rounded-lg text-xs font-bold border transition-colors',
                      isCurrent && 'ring-2 ring-[#D62927]',
                      isMarked
                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                        : isAnswered
                        ? 'bg-emerald-100 text-[#15803D] border-emerald-300'
                        : 'bg-white text-slate-700 border-slate-200'
                    )}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <Progress value={progress} className="h-2" />
      </CardHeader>

      <AlertDialog open={showResumeDialog} onOpenChange={setShowResumeDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Resume Previous Session?</AlertDialogTitle>
            <AlertDialogDescription>
              We found saved progress for this exam. Would you like to resume where you left off or start a new attempt?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={startNewSession}>Start New</AlertDialogCancel>
            <AlertDialogAction onClick={resumeSession}>Resume Progress</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showSubmitConfirm} onOpenChange={setShowSubmitConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit Examination?</AlertDialogTitle>
            <AlertDialogDescription>
              You have answered {answeredCount} of {quizMcqs.length} questions. Answers and explanations will be revealed after final submission.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Continue Exam</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleFinish}
              className="bg-[#D62927] hover:bg-[#b8201e] text-white"
            >
              Confirm Submit
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <CardContent>
        {displayLang !== 'en' && !hasTranslatedQuestion && (
          <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900">
            {uiLabels.fallback}
          </div>
        )}
        <div className="font-semibold text-base sm:text-lg mb-4 text-[#0F172A] leading-relaxed break-words" dangerouslySetInnerHTML={{ __html: displayQuestionHtml }} />
        {quizData.isMockTest && currentQuestion.topic && (
            <Badge variant="outline" className="mb-4">Topic: {currentQuestion.topic}</Badge>
        )}
        <RadioGroup
          key={currentQuestionIndex}
          value={userAnswer || ''}
          onValueChange={handleAnswerSelect}
          className="space-y-3"
          disabled={!isFormalExam && isQuestionAnswered}
        >
          {currentQuestion.options.map((option, index) => {
              const isTheCorrectAnswer = normalizeAnswer(currentQuestion.correctAnswer) === normalizeAnswer(option);
              const isUserChoice = normalizeAnswer(userAnswer) === normalizeAnswer(option);

              return (
                <div key={index}
                    className={cn(
                        "flex items-center gap-3 p-3.5 min-h-[48px] rounded-xl border transition-colors",
                        isFormalExam && isUserChoice ? "bg-[#FCE8E9]/50 border-[#D62927]" : "",
                        revealFeedback && isTheCorrectAnswer ? "bg-green-100 border-green-300" : "",
                        revealFeedback && isUserChoice && !isTheCorrectAnswer ? "bg-red-100 border-red-300" : ""
                    )}
                >
                    <RadioGroupItem value={option} id={`option-${index}`} className="shrink-0" />
                    <Label htmlFor={`option-${index}`} className="text-sm sm:text-base flex-1 cursor-pointer leading-snug break-words">
                        {displayOptions[index] || option}
                    </Label>
                    {revealFeedback && isTheCorrectAnswer && <CheckCircle className="w-5 h-5 text-green-600 shrink-0" />}
                    {revealFeedback && isUserChoice && !isTheCorrectAnswer && <XCircle className="w-5 h-5 text-red-600 shrink-0" />}
                </div>
              )
          })}
        </RadioGroup>

        {/* Formal Exam Controls: Mark for Review & Clear Response */}
        {isFormalExam && (
          <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={toggleMarkForReview}
              className={cn(
                'min-h-[40px] text-xs font-semibold gap-1.5',
                markedForReview[currentQuestionIndex] && 'bg-amber-50 border-amber-300 text-amber-900'
              )}
            >
              <Flag className="h-3.5 w-3.5" />
              {markedForReview[currentQuestionIndex] ? 'Marked for Review' : 'Mark for Review'}
            </Button>
            {isQuestionAnswered && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearCurrentResponse}
                className="min-h-[40px] text-xs font-semibold text-slate-600 gap-1.5"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Clear Response
              </Button>
            )}
          </div>
        )}

        {/* Explanations are strictly shown ONLY in Practice Mode before submission */}
        {revealFeedback && displaySolutionHtml && (
            <Accordion type="single" collapsible className="w-full mt-4">
                <AccordionItem value="item-1">
                    <AccordionTrigger>
                        <div className="flex items-center gap-2 text-primary">
                            <Lightbulb className="w-5 h-5" />
                            <span className="font-semibold">{uiLabels.explanation}</span>
                        </div>
                    </AccordionTrigger>
                    <AccordionContent>
                        <div className="p-4 bg-muted/50 rounded-lg border prose prose-sm max-w-none whitespace-pre-wrap break-words" dangerouslySetInnerHTML={{ __html: displaySolutionHtml }}/>
                    </AccordionContent>
                </AccordionItem>
            </Accordion>
        )}

      </CardContent>
      <CardFooter className="justify-between gap-2 border-t pt-4">
        <Button onClick={handlePrevious} variant="outline" disabled={isFirstQuestion || isSubmitting} className="min-h-[44px]">
            {uiLabels.prev}
        </Button>
        <div className="flex gap-2">
            {isLastQuestion ? (
            <Button
              onClick={() => (isFormalExam ? setShowSubmitConfirm(true) : handleFinish())}
              disabled={(!isFormalExam && !isQuestionAnswered) || isSubmitting}
              className="min-h-[44px] bg-[#D62927] hover:bg-[#b8201e] text-white font-semibold"
            >
                {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : null}
                {uiLabels.finish}
            </Button>
            ) : (
                <Button
                  onClick={handleNext}
                  disabled={(!isFormalExam && !isQuestionAnswered) || isSubmitting}
                  className="min-h-[44px] bg-[#0F172A] hover:bg-slate-800 text-white font-semibold"
                >
                {uiLabels.next}
                </Button>
            )}
        </div>
      </CardFooter>
    </Card>
  );
}
