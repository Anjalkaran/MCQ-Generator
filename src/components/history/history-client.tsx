
"use client";

import { useState } from 'react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Eye } from 'lucide-react';
import { formatReadableDate } from '@/lib/utils';
import type { MCQHistory } from '@/lib/types';

interface HistoryClientProps {
  initialHistory: MCQHistory[];
}

export function HistoryClient({ initialHistory }: HistoryClientProps) {
  const [history] = useState<MCQHistory[]>(initialHistory);

  if (history.length === 0) {
    return (
      <Card className="border-slate-200 bg-white">
        <CardContent className="p-8 text-center space-y-2">
          <p className="text-base font-semibold text-[#0F172A]">No examinations taken yet</p>
          <p className="text-sm text-slate-600">
            Attempt a Topic MCQ practice or Mock Test to see your scores and review history here.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {/* Mobile-First Card View */}
      <div className="space-y-2.5 md:hidden">
        {history.map((item) => {
          const pct = item.totalQuestions > 0 ? Math.round((item.score / item.totalQuestions) * 100) : 0;
          return (
            <div
              key={item.id}
              className="p-4 rounded-xl bg-white border border-slate-200 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0F172A] leading-snug">{item.topicTitle}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{formatReadableDate(item.takenAt)}</p>
                </div>
                <span
                  className={
                    pct >= 70
                      ? 'shrink-0 text-xs font-bold px-2.5 py-1 rounded-md bg-emerald-50 text-[#15803D]'
                      : 'shrink-0 text-xs font-bold px-2.5 py-1 rounded-md bg-amber-50 text-amber-800'
                  }
                >
                  {item.score}/{item.totalQuestions} ({pct}%)
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-xs text-slate-500">
                  {item.isMockTest ? 'Mock Examination' : 'Practice Session'}
                </span>
                <Dialog>
                  <DialogTrigger asChild>
                    <Button variant="outline" size="sm" className="min-h-[36px] text-xs font-semibold">
                      <Eye className="h-3.5 w-3.5 mr-1.5" />
                      Review Questions
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-xl">
                    <DialogHeader>
                      <DialogTitle>{item.topicTitle}</DialogTitle>
                      <DialogDescription>
                        Taken on {formatReadableDate(item.takenAt)} • Score: {item.score}/{item.totalQuestions}
                      </DialogDescription>
                    </DialogHeader>
                    <ScrollArea className="h-72 w-full pr-4">
                      <ol className="list-decimal list-inside space-y-3">
                        {item.questions.map((q, index) => (
                          <li key={index} className="text-sm">{q}</li>
                        ))}
                      </ol>
                    </ScrollArea>
                  </DialogContent>
                </Dialog>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Table View */}
      <Card className="hidden md:block border-slate-200 bg-white">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Your Past Exams</CardTitle>
          <CardDescription>Complete record of your completed mock tests and practice quizzes.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="border rounded-md">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Topic / Exam</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Date Taken</TableHead>
                  <TableHead className="text-right">Review</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.topicTitle}</TableCell>
                    <TableCell>{`${item.score} / ${item.totalQuestions}`}</TableCell>
                    <TableCell>{formatReadableDate(item.takenAt)}</TableCell>
                    <TableCell className="text-right">
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <Eye className="h-4 w-4" />
                            <span className="sr-only">View Questions</span>
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-xl">
                          <DialogHeader>
                            <DialogTitle>Questions for: {item.topicTitle}</DialogTitle>
                            <DialogDescription>
                              Exam taken on {formatReadableDate(item.takenAt)}
                            </DialogDescription>
                          </DialogHeader>
                          <ScrollArea className="h-72 w-full pr-4">
                            <ol className="list-decimal list-inside space-y-4">
                              {item.questions.map((q, index) => (
                                <li key={index} className="text-sm">{q}</li>
                              ))}
                            </ol>
                          </ScrollArea>
                        </DialogContent>
                      </Dialog>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
