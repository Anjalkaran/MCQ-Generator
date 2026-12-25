import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { getFirebaseDb } from '@/lib/firebase-admin';
import { getLeaderboardSnapshot } from '@/lib/leaderboard/server-rankings';
import { LeaderboardClient } from '@/components/leaderboard/leaderboard-client';

export const dynamic = 'force-dynamic';

export default async function LeaderboardPage() {
  const db = getFirebaseDb();
  let initialSnapshot: any = null;
  let pastWeeklyTests: any[] = [];
  let pastDailyTests: any[] = [];

  if (db) {
    const [snap, liveSnap, dailySnap] = await Promise.all([
      getLeaderboardSnapshot({ db, examCategory: 'MTS', period: 'weekly', page: 1, pageSize: 20 }).catch(() => null),
      db.collection('live_tests').select('title', 'type', 'examCategory', 'endTime').limit(30).get().catch(() => null),
      db.collection('dailyTests').select('title', 'examCategory').limit(30).get().catch(() => null),
    ]);
    initialSnapshot = snap;
    if (liveSnap) {
      pastWeeklyTests = liveSnap.docs.map((d) => ({
        id: d.id,
        title: d.data().title || d.id,
        examCategory: d.data().examCategory || 'MTS',
      }));
    }
    if (dailySnap) {
      pastDailyTests = dailySnap.docs.map((d) => ({
        id: d.id,
        title: d.data().title || d.id,
        examCategory: d.data().examCategory || 'MTS',
      }));
    }
  }

  return (
    <div className="space-y-6">
      <Suspense
        fallback={
          <div className="flex h-[50vh] w-full items-center justify-center">
            <Loader2 className="h-10 w-10 animate-spin text-[#D62927]" />
          </div>
        }
      >
        <LeaderboardClient
          initialSnapshot={initialSnapshot}
          pastWeeklyTests={pastWeeklyTests}
          pastDailyTests={pastDailyTests}
        />
      </Suspense>
    </div>
  );
}
