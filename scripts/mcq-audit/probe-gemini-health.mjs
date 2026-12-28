import fs from 'fs';
const key = fs.readFileSync('.env.gemini.local', 'utf8').match(/GEMINI_API_KEY\s*=\s*(.+)/)[1].trim().replace(/^["']|["']$/g, '');
for (const m of ['gemini-3.5-flash-lite', 'gemini-3.5-flash']) {
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Connection: 'close' },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'Reply OK' }] }], generationConfig: { maxOutputTokens: 4 } }),
      signal: AbortSignal.timeout(10000),
    });
    console.log(m, 'HTTP', r.status, r.headers.get('retry-after') || '');
  } catch (e) {
    console.log(m, 'ERR', e.message);
  }
}
process.exit(0);
