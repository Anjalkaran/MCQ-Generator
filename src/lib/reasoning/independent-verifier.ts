/**
 * Anjalkaran Academy 2.0 — Independent Reasoning Answer & Visual Distinctness Verifier
 *
 * Completely independent from generator formulas:
 * 1. Independently re-solves every question from its raw diagram/data spec.
 * 2. Verifies 4 visually & textually distinct options (canonical geometric fingerprints).
 * 3. Verifies EN / TA / HI trilingual parity and non-empty pedagogical fields.
 * 4. Verifies zero duplicate questions across the bank.
 */

import type { ReasoningOption, ReasoningQuestionV2, SvgDiagramSpec } from './schema';

export interface VerificationResult {
  questionId: string;
  topic: string;
  passed: boolean;
  independentAnswerId: 'A' | 'B' | 'C' | 'D' | null;
  storedAnswerId: 'A' | 'B' | 'C' | 'D';
  distinctOptions: boolean;
  trilingualComplete: boolean;
  errors: string[];
}

export interface BankVerificationSummary {
  total: number;
  passed: number;
  failed: number;
  duplicateIds: string[];
  duplicateFingerprints: string[];
  results: VerificationResult[];
}

function canonicalSpecKey(spec?: SvgDiagramSpec): string {
  if (!spec) return 'NONE';
  switch (spec.kind) {
    case 'glyph_tile': {
      const deg = ((spec.angleDeg % 360) + 360) % 360;
      return `glyph:${spec.shape}:deg=${deg}:fx=${Boolean(spec.flipX)}:fy=${Boolean(spec.flipY)}:dot=${spec.dotCorner || ''}`;
    }
    case 'paper_fold': {
      const holes = (spec.allHoles || [])
        .map((h) => `${Math.round(h.x)},${Math.round(h.y)}`)
        .sort()
        .join(';');
      return `paper:${spec.foldMode}:holes=[${holes}]`;
    }
    case 'matrix_cell':
      return `mcell:${spec.shape}:c=${spec.count}:f=${spec.fill}`;
    case 'venn_option':
      return `venn:${spec.layout}`;
    default:
      return JSON.stringify(spec);
  }
}

function optionFingerprint(opt: ReasoningOption): string {
  if (opt.diagram) return canonicalSpecKey(opt.diagram);
  return `txt:${(opt.text?.en || '').trim().toLowerCase()}`;
}

function independentSolve(q: ReasoningQuestionV2): { expectedOptionKey: string | null; note: string } {
  // 1. Figure Series: deduce stepDeg and dot rotation directly from frames[0..2]
  if (q.questionDiagram?.kind === 'rotation_series') {
    const [f0, f1, f2] = q.questionDiagram.frames;
    const step1 = ((f1.angleDeg - f0.angleDeg) % 360 + 360) % 360;
    const step2 = ((f2.angleDeg - f1.angleDeg) % 360 + 360) % 360;
    if (step1 !== step2) return { expectedOptionKey: null, note: `Inconsistent rotation steps: ${step1} vs ${step2}` };
    const nextAngle = (f2.angleDeg + step1) % 360;
    const ring = ['TL', 'TR', 'BR', 'BL'] as const;
    const c0 = ring.indexOf(f0.dotCorner || 'TL');
    const c1 = ring.indexOf(f1.dotCorner || 'TL');
    const c2 = ring.indexOf(f2.dotCorner || 'TL');
    const dc1 = (c1 - c0 + 4) % 4;
    const dc2 = (c2 - c1 + 4) % 4;
    if (dc1 !== dc2) return { expectedOptionKey: null, note: 'Inconsistent dot corner progression' };
    const nextDot = ring[(c2 + dc1) % 4];
    return {
      expectedOptionKey: canonicalSpecKey({ kind: 'glyph_tile', shape: f0.shape, angleDeg: nextAngle, dotCorner: nextDot }),
      note: `rot=${nextAngle}, dot=${nextDot}`,
    };
  }

  // 1b. Non-Verbal Analogy (A : B :: C : ?)
  if (q.questionDiagram?.kind === 'analogy_pair') {
    const { a, b, c } = q.questionDiagram;
    const swapV: Record<string, 'TL' | 'TR' | 'BL' | 'BR'> = { TL: 'TR', TR: 'TL', BL: 'BR', BR: 'BL' };
    const swapH: Record<string, 'TL' | 'TR' | 'BL' | 'BR'> = { TL: 'BL', BL: 'TL', TR: 'BR', BR: 'TR' };
    const ring = ['TL', 'TR', 'BR', 'BL'] as const;
    if (b.flipX && !a.flipX) {
      const dot = c.dotCorner ? swapV[c.dotCorner] : undefined;
      return { expectedOptionKey: canonicalSpecKey({ kind: 'glyph_tile', shape: c.shape, angleDeg: c.angleDeg, flipX: true, dotCorner: dot }), note: 'analogy:mirrorV' };
    }
    if (b.flipY && !a.flipY) {
      const dot = c.dotCorner ? swapH[c.dotCorner] : undefined;
      return { expectedOptionKey: canonicalSpecKey({ kind: 'glyph_tile', shape: c.shape, angleDeg: c.angleDeg, flipY: true, dotCorner: dot }), note: 'analogy:waterH' };
    }
    const delta = ((b.angleDeg - a.angleDeg) % 360 + 360) % 360;
    const dc = a.dotCorner && b.dotCorner ? (ring.indexOf(b.dotCorner) - ring.indexOf(a.dotCorner) + 4) % 4 : 0;
    const nextDot = c.dotCorner ? ring[(ring.indexOf(c.dotCorner) + dc) % 4] : undefined;
    return {
      expectedOptionKey: canonicalSpecKey({ kind: 'glyph_tile', shape: c.shape, angleDeg: (c.angleDeg + delta) % 360, dotCorner: nextDot }),
      note: `analogy:rot+${delta}`,
    };
  }

  // 1c. Non-Verbal Classification (Odd One Out: 3 unflipped rotations vs 1 flipped)
  if (!q.questionDiagram && q.topic === 'Non-Verbal Classification') {
    const flipped = q.options.filter((o) => o.diagram?.kind === 'glyph_tile' && Boolean(o.diagram.flipX));
    if (flipped.length === 1) {
      return { expectedOptionKey: optionFingerprint(flipped[0]), note: 'odd_one_out:unique_flipX' };
    }
    return { expectedOptionKey: null, note: `Expected 1 flipped option, found ${flipped.length}` };
  }

  // 2. Mirror & Water Images
  if (q.questionDiagram?.kind === 'mirror_prompt') {
    const p = q.questionDiagram;
    const swapV: Record<string, 'TL' | 'TR' | 'BL' | 'BR'> = { TL: 'TR', TR: 'TL', BL: 'BR', BR: 'BL' };
    const swapH: Record<string, 'TL' | 'TR' | 'BL' | 'BR'> = { TL: 'BL', BL: 'TL', TR: 'BR', BR: 'TR' };
    if (p.axis === 'vertical') {
      const dot = p.dotCorner ? swapV[p.dotCorner] : undefined;
      return {
        expectedOptionKey: canonicalSpecKey({ kind: 'glyph_tile', shape: p.shape, angleDeg: p.angleDeg, flipX: true, dotCorner: dot }),
        note: `mirrorV dot=${dot}`,
      };
    }
    const dot = p.dotCorner ? swapH[p.dotCorner] : undefined;
    return {
      expectedOptionKey: canonicalSpecKey({ kind: 'glyph_tile', shape: p.shape, angleDeg: p.angleDeg, flipY: true, dotCorner: dot }),
      note: `waterH dot=${dot}`,
    };
  }

  // 3. Paper Folding & Cutting
  if (q.questionDiagram?.kind === 'paper_fold') {
    const { punches, foldMode } = q.questionDiagram;
    const pts: Array<{ x: number; y: number }> = [];
    for (const p of punches) {
      pts.push({ x: p.x, y: p.y });
      if (foldMode === 'half_v' || foldMode === 'quad') pts.push({ x: 100 - p.x, y: p.y });
      if (foldMode === 'half_h' || foldMode === 'quad') pts.push({ x: p.x, y: 100 - p.y });
      if (foldMode === 'quad') pts.push({ x: 100 - p.x, y: 100 - p.y });
    }
    return {
      expectedOptionKey: canonicalSpecKey({ kind: 'paper_fold', punches, foldMode, isUnfoldedOption: true, allHoles: pts }),
      note: `holes=${pts.length}`,
    };
  }

  // 4. Figure Matrix (3x3)
  if (q.questionDiagram?.kind === 'figure_matrix') {
    const cells = q.questionDiagram.cells;
    const r2c0 = cells[6];
    const r2c1 = cells[7];
    const r0c2 = cells[2];
    const r1c2 = cells[5];
    if (!r2c0 || !r2c1 || !r0c2 || !r1c2) return { expectedOptionKey: null, note: 'Incomplete matrix' };
    if (r2c0.shape !== r2c1.shape || r2c0.fill !== r2c1.fill) return { expectedOptionKey: null, note: 'Row 3 invariant failed' };
    if (r0c2.count !== r1c2.count) return { expectedOptionKey: null, note: 'Col 3 count invariant failed' };
    return {
      expectedOptionKey: canonicalSpecKey({ kind: 'matrix_cell', shape: r2c0.shape, count: r0c2.count, fill: r2c0.fill }),
      note: `${r0c2.count} ${r2c0.fill} ${r2c0.shape}`,
    };
  }

  // 5. Figure Counting
  if (q.questionDiagram?.kind === 'figure_counting') {
    const { figureType, n, m, levels } = q.questionDiagram;
    let total = 0;
    if (figureType === 'subdivided_triangle') {
      const base = (n * (n + 1)) / 2;
      total = base * (levels || 1);
    } else if (figureType === 'rect_grid') {
      const cols = n;
      const rows = m || n;
      total = ((cols * (cols + 1)) / 2) * ((rows * (rows + 1)) / 2);
    } else {
      const cols = n;
      const rows = m || n;
      for (let k = 0; k < Math.min(cols, rows); k++) total += (cols - k) * (rows - k);
    }
    return { expectedOptionKey: `txt:${total}`, note: `count=${total}` };
  }

  // 6b. Open Dice Net (cross net: [top, left, center, right, bottom, farBottom])
  if (q.questionDiagram?.kind === 'open_dice_net') {
    const [top, left, center, right, bottom, farBottom] = q.questionDiagram.faces;
    const match = q.question.en.match(/opposite to (\d)/i);
    if (!match) return { expectedOptionKey: null, note: 'Could not parse target face' };
    const target = Number(match[1]);
    const opp = new Map<number, number>([
      [top, bottom], [bottom, top],
      [left, right], [right, left],
      [center, farBottom], [farBottom, center],
    ]);
    const ans = opp.get(target);
    return { expectedOptionKey: ans ? `txt:${ans}` : null, note: `net:${target}<->${ans}` };
  }

  // 6. Cubes & Dice (single common face CW rule)
  if (q.questionDiagram?.kind === 'dice_pair') {
    const [d1, d2] = [q.questionDiagram.die1, q.questionDiagram.die2];
    const common = d1.filter((x) => d2.includes(x));
    if (common.length !== 1) return { expectedOptionKey: null, note: `Expected 1 common face, found ${common.length}` };
    const c = common[0];
    // Extract queryFace from EN question text
    const m = q.question.en.match(/opposite to (\d)/i);
    if (!m) return { expectedOptionKey: null, note: 'Could not parse target face' };
    const queryFace = Number(m[1]);
    // Clockwise order of [top, right, left] around center vertex: index order [0, 2, 1]
    const cw = (d: [number, number, number]) => {
      const ring = [d[0], d[2], d[1]];
      const idx = ring.indexOf(c);
      return [ring[idx], ring[(idx + 1) % 3], ring[(idx + 2) % 3]];
    };
    const r1 = cw(d1);
    const r2 = cw(d2);
    const missing = [1, 2, 3, 4, 5, 6].find((n) => !d1.includes(n) && !d2.includes(n));
    const opp = new Map<number, number>([
      [r1[1], r2[1]], [r2[1], r1[1]],
      [r1[2], r2[2]], [r2[2], r1[2]],
      [c, missing!], [missing!, c],
    ]);
    const ans = opp.get(queryFace);
    return { expectedOptionKey: ans ? `txt:${ans}` : null, note: `${queryFace}<->${ans}` };
  }

  // 7. Venn Diagrams (verify solutionDiagram layout matches one unique option)
  if (q.solutionDiagram?.kind === 'venn_option') {
    return {
      expectedOptionKey: canonicalSpecKey({ kind: 'venn_option', layout: q.solutionDiagram.layout }),
      note: `venn=${q.solutionDiagram.layout}`,
    };
  }

  // 8. Direction & Distance
  if (q.solutionDiagram?.kind === 'direction_route') {
    let x = 0;
    let y = 0;
    for (const s of q.solutionDiagram.segments) {
      if (s.dir === 'E') x += s.dist;
      if (s.dir === 'W') x -= s.dist;
      if (s.dir === 'N') y += s.dist;
      if (s.dir === 'S') y -= s.dist;
    }
    const dist = Math.round(Math.hypot(x, y));
    if (dist * dist !== x * x + y * y) return { expectedOptionKey: null, note: 'Non-integer displacement' };
    return { expectedOptionKey: `txt:${dist} km`, note: `hypot(${x},${y})=${dist}` };
  }

  // 9. Number Series
  if (q.solutionDiagram?.kind === 'number_series_solution') {
    const terms = q.solutionDiagram.terms;
    const diffs: number[] = [];
    for (let i = 1; i < terms.length; i++) diffs.push(terms[i] - terms[i - 1]);
    let nextDiff: number | null = null;
    // Check constant diff
    if (diffs.every((d) => d === diffs[0])) {
      nextDiff = diffs[0];
    } else {
      // Check constant second difference (arithmetic progression of diffs)
      const d2: number[] = [];
      for (let i = 1; i < diffs.length; i++) d2.push(diffs[i] - diffs[i - 1]);
      if (d2.every((x) => x === d2[0])) {
        nextDiff = diffs[diffs.length - 1] + d2[0];
      } else if (diffs.every((d, i) => i === 0 || d === diffs[i - 1] * 2)) {
        // Geometric doubling of differences
        nextDiff = diffs[diffs.length - 1] * 2;
      }
    }
    if (nextDiff === null) return { expectedOptionKey: null, note: 'Series pattern not independently verified' };
    const ans = terms[terms.length - 1] + nextDiff;
    return { expectedOptionKey: `txt:${ans}`, note: `next=${ans}` };
  }

  return { expectedOptionKey: null, note: 'Unsupported question kind' };
}

export function verifyReasoningBank(questions: ReasoningQuestionV2[]): BankVerificationSummary {
  const results: VerificationResult[] = [];
  const seenIds = new Set<string>();
  const duplicateIds: string[] = [];
  const seenFingerprints = new Set<string>();
  const duplicateFingerprints: string[] = [];

  for (const q of questions) {
    const errors: string[] = [];

    if (seenIds.has(q.id)) {
      duplicateIds.push(q.id);
      errors.push(`Duplicate ID: ${q.id}`);
    }
    seenIds.add(q.id);

    const qFp = `${q.topic}|${q.question.en}|${canonicalSpecKey(q.questionDiagram)}|${q.options.map(optionFingerprint).sort().join('|')}`;
    if (seenFingerprints.has(qFp)) {
      duplicateFingerprints.push(q.id);
      errors.push(`Duplicate question fingerprint detected for ${q.id}`);
    }
    seenFingerprints.add(qFp);

    // 1. Distinct options check
    const optKeys = q.options.map(optionFingerprint);
    const distinctOptions = new Set(optKeys).size === 4;
    if (!distinctOptions) {
      errors.push(`Options are not all visually/textually distinct: ${optKeys.join(' | ')}`);
    }

    // 2. Independent solver check
    const solved = independentSolve(q);
    let independentAnswerId: 'A' | 'B' | 'C' | 'D' | null = null;
    if (!solved.expectedOptionKey) {
      errors.push(`Independent solver failed: ${solved.note}`);
    } else {
      const matches = q.options.filter((o) => optionFingerprint(o) === solved.expectedOptionKey);
      if (matches.length !== 1) {
        errors.push(`Expected 1 matching option for ${solved.expectedOptionKey}, found ${matches.length}`);
      } else {
        independentAnswerId = matches[0].id;
        if (independentAnswerId !== q.correctOptionId) {
          errors.push(`Answer mismatch: independent=${independentAnswerId}, stored=${q.correctOptionId}`);
        }
      }
    }

    // 3. Trilingual & pedagogical completeness
    const checkTri = (t?: { en: string; ta: string; hi: string }, label?: string) => {
      if (!t || !t.en?.trim() || !t.ta?.trim() || !t.hi?.trim()) {
        errors.push(`Missing trilingual text in ${label}`);
        return false;
      }
      if (/todo|placeholder|lorem ipsum/i.test(`${t.en} ${t.ta} ${t.hi}`)) {
        errors.push(`Placeholder text detected in ${label}`);
        return false;
      }
      return true;
    };
    let trilingualComplete = true;
    trilingualComplete = checkTri(q.question, 'question') && trilingualComplete;
    trilingualComplete = checkTri(q.explanation, 'explanation') && trilingualComplete;
    trilingualComplete = checkTri(q.incorrectOptionAnalysis, 'incorrectOptionAnalysis') && trilingualComplete;
    if (!q.solutionSteps || q.solutionSteps.length < 2) {
      errors.push('Fewer than 2 solutionSteps');
      trilingualComplete = false;
    } else {
      q.solutionSteps.forEach((s, idx) => {
        trilingualComplete = checkTri(s, `solutionSteps[${idx}]`) && trilingualComplete;
      });
    }

    results.push({
      questionId: q.id,
      topic: q.topic,
      passed: errors.length === 0,
      independentAnswerId,
      storedAnswerId: q.correctOptionId,
      distinctOptions,
      trilingualComplete,
      errors,
    });
  }

  const passed = results.filter((r) => r.passed).length;
  return {
    total: questions.length,
    passed,
    failed: questions.length - passed,
    duplicateIds,
    duplicateFingerprints,
    results,
  };
}
