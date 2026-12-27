/**
 * Registers the two private internal pilot lessons in quizwiz-be479 Firestore `lessons/`
 * for `shanmugasundaram.tsm@gmail.com` technical UAT.
 * Public Academy access remains disabled (`academyV2PublicEnabled: false`).
 */
import { getFirebaseDb } from '../src/lib/firebase-admin';

async function main() {
  const db = getFirebaseDb();
  const now = new Date().toISOString();

  const lessons = [
    {
      id: 'pilot-a-ep001',
      episodeId: 'A-EP001',
      title: '[Internal Pilot] A-EP001 — Postal Knowledge Tamil Classroom (V5)',
      description:
        'Internal technical pilot only. Postal Knowledge Tamil masterclass (1080p with synchronized subtitles; no separate 360p asset).',
      examCategories: ['MTS', 'POSTMAN', 'PA'],
      part: 'Part A',
      subjectName: 'Post Office Guide Part I',
      topicId: 'MTS-PA-S1-T1',
      topicName: 'Organization of the Department',
      order: 1,
      accessTier: 'free',
      status: 'PUBLISHED',
      isInternalPilot: true,
      pilotOnly: true,
      updatedAt: now,
      variants: {
        Tamil: {
          language: 'Tamil',
          provider: 'cloudflare_r2',
          providerAssetId: 'pilot/a-ep001/ANJALKARAN_A_EP001_V5_TAMIL_PILOT.mp4',
          subtitleObjectKey: 'pilot/a-ep001/A_EP001_V5_TAMIL_PILOT.vtt',
          durationSeconds: 1157,
          resolution: '1920x1080',
          availableQualities: ['1080p'],
          status: 'PUBLISHED',
          chapters: [
            { id: 'c1', label: '01. Postal Knowledge Introduction', seconds: 0 },
            { id: 'c2', label: '02. Core Departmental Structure', seconds: 300 },
            { id: 'c3', label: '03. Key Exam Takeaways', seconds: 720 },
          ],
        },
      },
    },
    {
      id: 'pilot-b-math-ep002',
      episodeId: 'B-MATH-EP002',
      title: '[Internal Pilot] B-MATH-EP002 — BODMAS & Simplification (Tamil Digital Pen)',
      description:
        'Internal technical pilot only. BODMAS & Simplification Tamil Digital Pen classroom (1080p + 360p Low-Data quality switching & synchronized subtitles).',
      examCategories: ['MTS', 'POSTMAN', 'PA'],
      part: 'Part B',
      subjectName: 'Basic Arithmetic',
      topicId: 'MTS-PB-S2-T1',
      topicName: 'BODMAS',
      order: 2,
      accessTier: 'free',
      status: 'PUBLISHED',
      isInternalPilot: true,
      pilotOnly: true,
      updatedAt: now,
      variants: {
        Tamil: {
          language: 'Tamil',
          provider: 'cloudflare_r2',
          providerAssetId: 'pilot/b-math-ep002/B_MATH_EP002_STAGE_C_V2_DIGITAL_PEN_PILOT_TA_1080P.mp4',
          lowDataAssetId: 'pilot/b-math-ep002/B_MATH_EP002_STAGE_C_V2_DIGITAL_PEN_PILOT_TA_360P.mp4',
          subtitleObjectKey: 'pilot/b-math-ep002/B_MATH_EP002_STAGE_C_V2_TA.vtt',
          durationSeconds: 261,
          resolution: '1920x1080 / 640x360',
          availableQualities: ['1080p', '360p'],
          status: 'PUBLISHED',
          chapters: [
            { id: 'c1', label: '01. BODMAS Rule & Order', seconds: 0 },
            { id: 'c2', label: '02. Worked Simplification Examples', seconds: 90 },
            { id: 'c3', label: '03. Exam Speed Practice', seconds: 180 },
          ],
        },
      },
    },
  ];

  for (const lesson of lessons) {
    await db.collection('lessons').doc(lesson.id).set(lesson, { merge: true });
    console.log(`REGISTERED_PILOT_LESSON | ${lesson.id} (${lesson.episodeId})`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
