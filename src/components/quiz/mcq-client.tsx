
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
import type { MCQData, MCQHistory } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";
import { Clock, PlusCircle, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { getGeneratedQuiz, saveMCQHistory } from "@/lib/firestore";
import { getFirebaseAuth } from "@/lib/firebase";
import type { User } from "firebase/auth";
import { BookmarkButton } from "@/components/dashboard/bookmark-button";
import { MCQCommentDialog } from "@/components/dashboard/mcq-comment-dialog";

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
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const quizStartTimeRef = useRef<number | null>(null);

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
        const durationInSeconds = Math.round((Date.now() - quizStartTimeRef.current) / 1000);

        const score = quizData.mcqs.reduce((acc, mcq, index) => {
             const userAnswer = selectedAnswers[index];
             // Ensure comparison is case-insensitive and trims whitespace
             const isCorrect = userAnswer?.trim().toLowerCase() === mcq.correctAnswer.trim().toLowerCase();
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
  }, [quizData, selectedAnswers, router, topicId, currentUser, toast]);

  useEffect(() => {
    setIsClient(true);
    const fetchQuizData = async () => {
        const firestoreQuiz = await getGeneratedQuiz(topicId);
        if (firestoreQuiz) {
            setQuizData(firestoreQuiz);
            if (firestoreQuiz.timeLimit) {
                setTimeLeft(firestoreQuiz.timeLimit);
            }
        } else {
            toast({ title: "Error", description: "Quiz not found. It may have expired.", variant: "destructive" });
            router.push('/dashboard');
        }
        quizStartTimeRef.current = Date.now();
    };

    fetchQuizData();
  }, [topicId, router, toast]);
  
  useEffect(() => {
    if (timeLeft === 0) {
      toast({
        title: "Time's Up!",
        description: "Your exam has been automatically submitted.",
      });
      handleFinish();
      return;
    }

    if (timeLeft === null || timeLeft < 0) {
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
}, [timeLeft, handleFinish, toast]);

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

  const handleSkip = () => {
    if (!isLastQuestion) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    }
  }

  const handleAnswerSelect = (value: string) => {
    setSelectedAnswers({
      ...selectedAnswers,
      [currentQuestionIndex]: value,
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

  const uiLabels = {
    en: {
      qOf: `Question ${currentQuestionIndex + 1} of ${quizMcqs.length}`,
      prev: 'Previous',
      skip: 'Skip',
      next: 'Next',
      finish: quizData.isMockTest ? 'Finish Exam' : 'Finish Practice',
      fallback: '',
    },
    ta: {
      qOf: `கேள்வி ${currentQuestionIndex + 1} / ${quizMcqs.length}`,
      prev: 'முந்தைய',
      skip: 'தவிர்',
      next: 'அடுத்து',
      finish: quizData.isMockTest ? 'தேர்வை முடி' : 'பயிற்சியை முடி',
      fallback: 'தமிழ் மொழிபெயர்ப்பு இல்லை — ஆங்கிலம் காட்டப்படுகிறது',
    },
    hi: {
      qOf: `प्रश्न ${currentQuestionIndex + 1} / ${quizMcqs.length}`,
      prev: 'पिछला',
      skip: 'छोड़ें',
      next: 'अगला',
      finish: quizData.isMockTest ? 'परीक्षा समाप्त करें' : 'अभ्यास समाप्त करें',
      fallback: 'हिंदी अनुवाद उपलब्ध नहीं — अंग्रेजी प्रदर्शित है',
    },
  }[displayLang];

  return (
    <Card className="w-full shadow-lg">
      <CardHeader>
        <div className="flex flex-wrap justify-between items-start gap-2">
            <div>
                <CardTitle className="text-xl sm:text-2xl font-headline">{topic.title}</CardTitle>
                <CardDescription>
                {uiLabels.qOf}
                </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs" role="group" aria-label="Question Language">
                  {(['en', 'ta', 'hi'] as const).map((langCode) => (
                    <button
                      key={langCode}
                      type="button"
                      onClick={() => setDisplayLang(langCode)}
                      className={`px-2 py-1 rounded font-medium transition-colors ${
                        displayLang === langCode
                          ? 'bg-[#D62927] text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {langCode === 'en' ? 'EN' : langCode === 'ta' ? 'தமிழ்' : 'हिंदी'}
                    </button>
                  ))}
                </div>
                <BookmarkButton mcq={currentQuestion} topicId={topicId} />
                <MCQCommentDialog 
                  questionId={currentQuestion.questionId || topicId + currentQuestionIndex} 
                  mcq={currentQuestion}
                  topicId={topicId}
                  mode="admin"
                />
                {timeLeft !== null && (
                    <div className="flex items-center gap-2">
                        <div className="flex items-center gap-2 text-lg font-semibold text-primary">
                            <Clock className="h-6 w-6" />
                            <span>{formatTime(timeLeft)}</span>
                        </div>
                        <Button 
                            size="icon" 
                            variant="ghost" 
                            onClick={handleExtendTime}
                            disabled={timeExtensionsUsed >= MAX_TIME_EXTENSIONS}
                            aria-label="Extend Time"
                        >
                            <PlusCircle className="h-5 w-5" />
                        </Button>
                    </div>
                )}
            </div>
        </div>
        <Progress value={progress} className="mt-4" />
      </CardHeader>
      <CardContent>
        {displayLang !== 'en' && !hasTranslatedQuestion && (
          <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900">
            {uiLabels.fallback}
          </div>
        )}
        <div className="font-semibold text-base sm:text-lg mb-6 break-words leading-relaxed" dangerouslySetInnerHTML={{ __html: displayQuestionHtml }} />
        <RadioGroup
          key={currentQuestionIndex}
          value={selectedAnswers[currentQuestionIndex]}
          onValueChange={handleAnswerSelect}
          className="space-y-4"
        >
          {currentQuestion.options.map((canonicalOption, index) => (
            <div key={index} className="flex items-start space-x-2">
              <RadioGroupItem value={canonicalOption} id={`option-${index}`} className="mt-1 shrink-0" />
              <Label htmlFor={`option-${index}`} className="text-sm sm:text-base cursor-pointer break-words leading-snug">
                {displayOptions[index] || canonicalOption}
              </Label>
            </div>
          ))}
        </RadioGroup>
      </CardContent>
      <CardFooter className="justify-between">
        <Button onClick={handlePrevious} variant="outline" disabled={isFirstQuestion || isSubmitting}>
            {uiLabels.prev}
        </Button>
        <div className="flex gap-2">
            {isLastQuestion ? (
            <Button onClick={handleFinish} disabled={!selectedAnswers[currentQuestionIndex] || isSubmitting}>
                {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : null}
                {uiLabels.finish}
            </Button>
            ) : (
            <>
                <Button onClick={handleSkip} variant="outline" disabled={isSubmitting}>
                {uiLabels.skip}
                </Button>
                <Button onClick={handleNext} disabled={!selectedAnswers[currentQuestionIndex] || isSubmitting}>
                {uiLabels.next}
                </Button>
            </>
            )}
        </div>
      </CardFooter>
    </Card>
  );
}
