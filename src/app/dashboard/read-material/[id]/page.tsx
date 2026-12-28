"use client";

import { useDashboard } from '@/context/dashboard-context';
import { useParams, useRouter } from 'next/navigation';
import { MaterialContent } from '@/components/dashboard/material-viewer';
import { Loader2, AlertCircle, Home, Lock, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useMemo, useState, useEffect } from 'react';
import { ADMIN_EMAILS } from '@/lib/constants';
import { getFirebaseAuth } from '@/lib/firebase';
import type { StudyMaterial } from '@/lib/types';

export default function ReadMaterialPage() {
    const { id } = useParams();
    const router = useRouter();
    const { studyMaterials, topics, isLoading, userData } = useDashboard();

    const isAdmin = Boolean(userData?.email && ADMIN_EMAILS.includes(userData.email));
    const [signedPdfUrl, setSignedPdfUrl] = useState<string | null>(null);
    const [accessError, setAccessError] = useState<string | null>(null);
    const [loadingSigned, setLoadingSigned] = useState(false);

    const material = useMemo(() => {
        if (isLoading || !id) return null;
        const materialId = id as string;

        if (materialId.startsWith('v_')) {
            const topicId = materialId.slice(2);
            const topic = topics.find(t => t.id === topicId);
            if (topic && topic.material) {
                return {
                    id: materialId,
                    topicId: topic.id,
                    fileName: topic.title,
                    fileType: 'docx',
                    content: topic.material,
                    examCategories: topic.examCategories,
                    uploadedAt: new Date()
                } as any as StudyMaterial;
            }
        }

        return studyMaterials.find(m => m.id === materialId) || null;
    }, [id, studyMaterials, topics, isLoading]);

    const isPrivateR2 = Boolean(material && (material as any).storageProvider === 'cloudflare_r2');

    useEffect(() => {
        if (!material || !isPrivateR2) return;
        let cancelled = false;
        const fetchProtectedUrl = async () => {
            setLoadingSigned(true);
            setAccessError(null);
            try {
                const auth = getFirebaseAuth();
                const idToken = await auth?.currentUser?.getIdToken();
                if (!idToken) throw new Error('Please sign in to access this study material.');
                const res = await fetch('/api/study-material/access-url', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
                    body: JSON.stringify({ materialId: material.id }),
                });
                const data = await res.json();
                if (!res.ok || !data.url) {
                    throw new Error(data.error || 'You do not have access to this study material.');
                }
                if (!cancelled) setSignedPdfUrl(data.url);
            } catch (e: any) {
                if (!cancelled) setAccessError(e?.message || 'Access denied.');
            } finally {
                if (!cancelled) setLoadingSigned(false);
            }
        };
        fetchProtectedUrl();
        return () => { cancelled = true; };
    }, [material, isPrivateR2]);

    if (isLoading || loadingSigned) {
        return (
            <div className="flex h-screen w-full items-center justify-center flex-col gap-4 bg-white">
                <Loader2 className="h-10 w-10 animate-spin text-primary" />
                <p className="text-sm font-bold text-slate-400 uppercase tracking-widest animate-pulse">
                    Securing Study Material...
                </p>
            </div>
        );
    }

    if (!material) {
        return (
            <div className="flex h-screen w-full items-center justify-center flex-col gap-6 bg-slate-50 p-6 text-center">
                <div className="h-20 w-20 bg-red-50 rounded-full flex items-center justify-center mb-2">
                    <AlertCircle className="h-10 w-10 text-red-500" />
                </div>
                <div className="space-y-2">
                    <h1 className="text-2xl font-black text-slate-900">Material Not Found</h1>
                    <p className="text-slate-500 max-w-xs mx-auto">
                        This content may have been unpublished or you might not have the required permissions to view it.
                    </p>
                </div>
                <div className="flex gap-4">
                    <Button variant="outline" onClick={() => router.back()} className="rounded-xl font-bold">
                        Go Back
                    </Button>
                    <Button onClick={() => router.push('/dashboard')} className="rounded-xl font-bold">
                        <Home className="mr-2 h-4 w-4" /> Dashboard
                    </Button>
                </div>
            </div>
        );
    }

    if (isPrivateR2) {
        if (accessError) {
            return (
                <div className="flex h-screen w-full items-center justify-center flex-col gap-5 bg-slate-50 p-6 text-center">
                    <div className="h-16 w-16 bg-amber-50 rounded-full flex items-center justify-center">
                        <Lock className="h-8 w-8 text-amber-600" />
                    </div>
                    <div className="space-y-2 max-w-md">
                        <h1 className="text-xl font-bold text-slate-900">Protected Study Material</h1>
                        <p className="text-sm text-slate-600">{accessError}</p>
                    </div>
                    <div className="flex gap-3">
                        <Button variant="outline" onClick={() => router.push('/dashboard/study-material')}>
                            <ArrowLeft className="h-4 w-4 mr-1.5" /> Back to Materials
                        </Button>
                        <Button className="bg-[#D62927] hover:bg-[#b82220] text-white" onClick={() => router.push('/dashboard/upgrade')}>
                            Upgrade Membership
                        </Button>
                    </div>
                </div>
            );
        }

        return (
            <main className="h-screen w-full flex flex-col bg-slate-900">
                <header className="flex items-center justify-between px-4 py-3 bg-[#0F172A] text-white border-b border-slate-800">
                    <div className="flex items-center gap-3 min-w-0">
                        <Button size="sm" variant="ghost" className="text-white hover:bg-slate-800" onClick={() => router.push('/dashboard/study-material')}>
                            <ArrowLeft className="h-4 w-4 mr-1" /> Back
                        </Button>
                        <h1 className="text-sm font-bold truncate">{(material as any).title || material.fileName}</h1>
                    </div>
                    <span className="text-[11px] px-2.5 py-1 rounded-full bg-slate-800 text-slate-200 font-semibold shrink-0">
                        {(material as any).language || 'English'} • Protected PDF
                    </span>
                </header>
                {signedPdfUrl && (
                    <iframe
                        src={signedPdfUrl}
                        title={(material as any).title || material.fileName}
                        className="w-full flex-1 bg-white"
                    />
                )}
            </main>
        );
    }

    return (
        <main className="h-screen w-full bg-white overflow-hidden">
            <MaterialContent material={material} isAdmin={isAdmin} isFullPage={true} />
        </main>
    );
}
