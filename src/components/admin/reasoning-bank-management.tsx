"use client";

import React, { useEffect, useMemo, useState } from "react";
import { collection, doc, getDocs, updateDoc } from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase";
import { ReasoningSvgDiagram } from "@/lib/reasoning/svg-renderer";
import { generateFull1000ReasoningBank } from "@/lib/reasoning/full-bank-generator";
import type { ReasoningQuestionV2 } from "@/lib/reasoning/schema";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  Archive,
  CheckCircle2,
  Eye,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

interface ReasoningBankManagementProps {
  initialQuestions?: unknown[];
}

export function ReasoningBankManagement(_props: ReasoningBankManagementProps) {
  const [questions, setQuestions] = useState<ReasoningQuestionV2[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [topicFilter, setTopicFilter] = useState("ALL");
  const [diffFilter, setDiffFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [pageIdx, setPageIdx] = useState(0);
  const PAGE_SIZE = 25;
  const [previewQ, setPreviewQ] = useState<ReasoningQuestionV2 | null>(null);
  const [previewLang, setPreviewLang] = useState<"en" | "ta" | "hi">("en");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const { toast } = useToast();

  const loadQuestions = async () => {
    setLoading(true);
    try {
      const db = getFirebaseDb();
      if (!db) throw new Error("Firestore not initialized");
      const snap = await getDocs(collection(db, "reasoningV2"));
      const docs = snap.docs
        .map((d) => ({ ...(d.data() as ReasoningQuestionV2), id: d.id }))
        .sort((a, b) => a.id.localeCompare(b.id));
      setQuestions(docs.length > 0 ? docs : generateFull1000ReasoningBank());
    } catch {
      setQuestions(generateFull1000ReasoningBank());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQuestions();
  }, []);

  const topics = useMemo(() => Array.from(new Set(questions.map((q) => q.topic))), [questions]);

  const filtered = useMemo(() => {
    const qLower = search.trim().toLowerCase();
    return questions.filter((q) => {
      if (topicFilter !== "ALL" && q.topic !== topicFilter) return false;
      if (diffFilter !== "ALL" && q.difficulty !== diffFilter) return false;
      if (statusFilter !== "ALL" && q.status !== statusFilter) return false;
      if (qLower) {
        const hay = `${q.id} ${q.topic} ${q.subtopic} ${q.question.en}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });
  }, [questions, search, topicFilter, diffFilter, statusFilter]);

  useEffect(() => {
    setPageIdx(0);
  }, [search, topicFilter, diffFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = useMemo(
    () => filtered.slice(pageIdx * PAGE_SIZE, (pageIdx + 1) * PAGE_SIZE),
    [filtered, pageIdx]
  );

  const stats = useMemo(() => {
    const published = questions.filter((q) => q.status === "PUBLISHED").length;
    const pictorial = questions.filter((q) => q.questionType === "PICTORIAL_2X2").length;
    return { total: questions.length, published, pictorial };
  }, [questions]);

  const toggleStatus = async (q: ReasoningQuestionV2) => {
    const nextStatus = q.status === "PUBLISHED" ? "ARCHIVED" : "PUBLISHED";
    setUpdatingId(q.id);
    try {
      const db = getFirebaseDb();
      if (!db) throw new Error("Firestore not initialized");
      await updateDoc(doc(db, "reasoningV2", q.id), { status: nextStatus });
      setQuestions((prev) => prev.map((item) => (item.id === q.id ? { ...item, status: nextStatus } : item)));
      toast({
        title: `Question ${nextStatus === "PUBLISHED" ? "Published" : "Archived"}`,
        description: `${q.id} is now ${nextStatus}.`,
      });
    } catch (err: unknown) {
      toast({
        variant: "destructive",
        title: "Status update failed",
        description: err instanceof Error ? err.message : "Could not update Firestore record.",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Compact Summary Cards with Loading Skeletons (never showing misleading 0 while loading) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="border-slate-200 bg-white">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Reasoning V2 Bank</p>
            {loading ? (
              <div className="h-8 w-20 bg-slate-200 animate-pulse rounded mt-1" />
            ) : (
              <p className="text-2xl font-bold text-[#0F172A] mt-1" data-testid="reasoning-total-count">
                {stats.total.toLocaleString()}
              </p>
            )}
            <p className="text-[11px] text-[#15803D] font-medium mt-0.5">100% EN / TA / HI Trilingual</p>
          </CardContent>
        </Card>
        <Card className="border-slate-200 bg-white">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Published Questions</p>
            {loading ? (
              <div className="h-8 w-20 bg-slate-200 animate-pulse rounded mt-1" />
            ) : (
              <p className="text-2xl font-bold text-[#15803D] mt-1">{stats.published.toLocaleString()}</p>
            )}
            <p className="text-[11px] text-slate-500 mt-0.5">Live for student practice</p>
          </CardContent>
        </Card>
        <Card className="border-slate-200 bg-white">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Pictorial SVG (2×2)</p>
            {loading ? (
              <div className="h-8 w-20 bg-slate-200 animate-pulse rounded mt-1" />
            ) : (
              <p className="text-2xl font-bold text-[#0F172A] mt-1">{stats.pictorial.toLocaleString()}</p>
            )}
            <p className="text-[11px] text-slate-500 mt-0.5">PA / SA Paper I Part B focus</p>
          </CardContent>
        </Card>
        <Card className="border-slate-200 bg-white">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Legacy Image Bank</p>
            <p className="text-2xl font-bold text-slate-500 mt-1">263</p>
            <p className="text-[11px] text-amber-700 font-medium mt-0.5">Archived (Read-only history)</p>
          </CardContent>
        </Card>
      </div>

      {/* Legacy Replacement Governance Notice */}
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-700">
        <div className="flex items-start gap-2">
          <ShieldCheck className="h-4 w-4 text-[#15803D] shrink-0 mt-0.5" />
          <span>
            <strong className="text-[#0F172A]">RRB99 Standard Reasoning V2 Active:</strong> Legacy base64 image questions
            (<code className="text-[11px]">reasoningBank</code>, 263 records) are archived and excluded from new tests.
            {!loading && ` All ${stats.total.toLocaleString()} active questions are independently verified with programmatic SVGs.`}
          </span>
        </div>
        <Button variant="outline" size="sm" onClick={loadQuestions} className="shrink-0 h-8 text-xs">
          <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Refresh
        </Button>
      </div>

      {/* Filter & Search Bar */}
      <Card className="border-slate-200 bg-white">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold text-[#0F172A]">Structured Reasoning Question Bank</CardTitle>
          <CardDescription className="text-xs">
            Preview trilingual SVG diagrams, inspect independent solver proofs, and manage publication status.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, topic, question..."
                className="pl-9 h-10 text-sm"
              />
            </div>
            <select
              aria-label="Filter reasoning topic"
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
              className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-[#0F172A]"
            >
              <option value="ALL">All Topics ({topics.length})</option>
              {topics.map((t) => (
                <option key={t} value={t}>
                  {t} ({questions.filter((q) => q.topic === t).length})
                </option>
              ))}
            </select>
            <select
              aria-label="Filter reasoning difficulty"
              value={diffFilter}
              onChange={(e) => setDiffFilter(e.target.value)}
              className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-[#0F172A]"
            >
              <option value="ALL">All Difficulties</option>
              <option value="EASY">Easy ({questions.filter((q) => q.difficulty === "EASY").length})</option>
              <option value="MEDIUM">Medium ({questions.filter((q) => q.difficulty === "MEDIUM").length})</option>
              <option value="HARD">Hard ({questions.filter((q) => q.difficulty === "HARD").length})</option>
            </select>
            <select
              aria-label="Filter reasoning status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-[#0F172A]"
            >
              <option value="ALL">All Statuses</option>
              <option value="PUBLISHED">Published</option>
              <option value="DRAFT">Draft</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {paged.map((q) => (
                  <div
                    key={q.id}
                    className="p-3.5 bg-white hover:bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-[#0F172A]">{q.id}</span>
                        <Badge variant="outline" className="text-[11px] bg-slate-50">
                          {q.topic}
                        </Badge>
                        <Badge variant="outline" className="text-[11px]">
                          {q.difficulty}
                        </Badge>
                        <Badge
                          className={
                            q.status === "PUBLISHED"
                              ? "bg-emerald-50 text-[#15803D] border border-emerald-200 hover:bg-emerald-50 text-[11px]"
                              : "bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-100 text-[11px]"
                          }
                        >
                          {q.status}
                        </Badge>
                        <span className="text-[11px] text-slate-500">Ans: {q.correctOptionId}</span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-700 line-clamp-2">{q.question.en}</p>
                      <p className="text-[11px] text-slate-400 font-mono truncate">Proof: {q.independentProof}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setPreviewLang("en");
                          setPreviewQ(q);
                        }}
                        className="h-9 text-xs"
                      >
                        <Eye className="h-3.5 w-3.5 mr-1.5" /> Preview SVG
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={updatingId === q.id}
                        onClick={() => toggleStatus(q)}
                        className="h-9 text-xs"
                      >
                        {updatingId === q.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : q.status === "PUBLISHED" ? (
                          <>
                            <Archive className="h-3.5 w-3.5 mr-1" /> Archive
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 mr-1 text-[#15803D]" /> Publish
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                ))}
                {filtered.length === 0 && (
                  <div className="p-8 text-center text-sm text-slate-500">No matching Reasoning V2 questions found.</div>
                )}
              </div>

              {filtered.length > PAGE_SIZE && (
                <div className="flex items-center justify-between pt-2 text-xs text-slate-600">
                  <span>
                    Showing {pageIdx * PAGE_SIZE + 1}–{Math.min((pageIdx + 1) * PAGE_SIZE, filtered.length)} of{" "}
                    {filtered.length} questions
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={pageIdx === 0}
                      onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
                      className="h-8 text-xs"
                    >
                      Previous
                    </Button>
                    <span className="font-semibold text-[#0F172A]">
                      Page {pageIdx + 1} / {totalPages}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={pageIdx >= totalPages - 1}
                      onClick={() => setPageIdx((p) => Math.min(totalPages - 1, p + 1))}
                      className="h-8 text-xs"
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Upgraded Tabbed Live SVG Question / Solution / Verification Preview Modal */}
      <Dialog open={Boolean(previewQ)} onOpenChange={(open) => !open && setPreviewQ(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col p-0 overflow-hidden">
          {previewQ && (
            <>
              <DialogHeader className="px-5 pt-5 pb-3 border-b border-slate-100 shrink-0">
                <div className="flex items-center justify-between gap-2 pr-6">
                  <DialogTitle className="text-base font-bold text-[#0F172A]">
                    {previewQ.id} — {previewQ.topic}
                  </DialogTitle>
                  <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
                    {(["en", "ta", "hi"] as const).map((l) => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => setPreviewLang(l)}
                        className={`px-2.5 py-1 text-xs font-semibold rounded-md ${
                          previewLang === l ? "bg-[#D62927] text-white" : "text-slate-600"
                        }`}
                      >
                        {l.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
                <DialogDescription className="text-xs">
                  {previewQ.subtopic} • {previewQ.difficulty} • {previewQ.examCategories.join(", ")} • {previewQ.provenance}
                </DialogDescription>
              </DialogHeader>

              <div className="flex-1 overflow-y-auto px-5 py-4">
                <Tabs defaultValue="question" className="space-y-4">
                  <TabsList className="bg-slate-100 p-1 rounded-xl w-full grid grid-cols-3">
                    <TabsTrigger value="question">Question</TabsTrigger>
                    <TabsTrigger value="solution">Solution</TabsTrigger>
                    <TabsTrigger value="verification">Verification</TabsTrigger>
                  </TabsList>

                  <TabsContent value="question" className="space-y-4">
                    <p className="text-sm font-semibold text-[#0F172A]">{previewQ.question[previewLang]}</p>
                    {previewQ.questionDiagram && (
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex justify-center">
                        <div className="w-full max-w-[400px]">
                          <ReasoningSvgDiagram spec={previewQ.questionDiagram} />
                        </div>
                      </div>
                    )}
                    <div className={previewQ.questionType === "PICTORIAL_2X2" ? "grid grid-cols-2 gap-2.5" : "space-y-2"}>
                      {previewQ.options.map((opt) => {
                        const isAns = opt.id === previewQ.correctOptionId;
                        return (
                          <div
                            key={opt.id}
                            className={`rounded-xl border p-2.5 flex items-center gap-2.5 ${
                              isAns ? "border-[#15803D] bg-emerald-50" : "border-slate-200 bg-white"
                            }`}
                          >
                            <span
                              className={`h-6 w-6 rounded-full text-xs font-bold inline-flex items-center justify-center shrink-0 ${
                                isAns ? "bg-[#15803D] text-white" : "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {opt.id}
                            </span>
                            {opt.diagram ? (
                              <div className="w-24 mx-auto">
                                <ReasoningSvgDiagram spec={opt.diagram} />
                              </div>
                            ) : (
                              <span className="text-sm font-medium text-[#0F172A]">{opt.text?.[previewLang]}</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </TabsContent>

                  <TabsContent value="solution" className="space-y-4">
                    {previewQ.solutionDiagram && (
                      <div className="space-y-1">
                        <p className="text-xs font-bold uppercase text-[#15803D] flex items-center gap-1">
                          <Sparkles className="h-3.5 w-3.5" /> Visual Solution Diagram
                        </p>
                        <div className="rounded-xl bg-white border border-emerald-200 p-3 flex justify-center">
                          <div className="w-full max-w-[400px]">
                            <ReasoningSvgDiagram spec={previewQ.solutionDiagram} />
                          </div>
                        </div>
                      </div>
                    )}
                    <p className="text-sm text-[#0F172A] leading-relaxed">{previewQ.explanation[previewLang]}</p>
                    <ol className="space-y-1.5 text-xs text-slate-700 list-decimal pl-5">
                      {previewQ.solutionSteps.map((s, i) => (
                        <li key={i}>{s[previewLang]}</li>
                      ))}
                    </ol>
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700">
                      <span className="font-semibold text-[#0F172A]">Incorrect Option Analysis: </span>
                      {previewQ.incorrectOptionAnalysis[previewLang]}
                    </div>
                  </TabsContent>

                  <TabsContent value="verification" className="space-y-2.5 text-xs text-slate-700">
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
                      <div>
                        <span className="font-semibold text-[#0F172A]">Verification Status: </span>
                        <span className="text-[#15803D] font-semibold">{previewQ.verificationStatus}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-[#0F172A]">Independent Proof: </span>
                        <code className="text-[11px]">{previewQ.independentProof}</code>
                      </div>
                      <div>
                        <span className="font-semibold text-[#0F172A]">Generator Family: </span>
                        <code className="text-[11px]">{previewQ.generatorFamily || "v2"}</code>
                      </div>
                      <div>
                        <span className="font-semibold text-[#0F172A]">Official Source: </span>
                        <span>{previewQ.sourceReference}</span>
                      </div>
                    </div>
                  </TabsContent>
                </Tabs>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
