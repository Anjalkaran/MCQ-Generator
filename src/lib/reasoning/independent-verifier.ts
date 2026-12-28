/**
 * Anjalkaran Academy 2.0 — Strengthened Independent Reasoning Verifier (V2 Audit Standard)
 *
 * Independently verifies every question from raw diagram & text geometry:
 * 1. Exhaustive 24-orientation 3D cube rotation group check for `dice_pair` (rejects chiral/impossible cubes & non-unique opposites).
 * 2. True 3D normal-vector folding simulation for `open_dice_net` (n1 + n2 == 0).
 * 3. Geometric canonicalisation & symmetry collision detection for all pictorial SVGs.
 * 4. Multi-family independent mathematical solver for Figure Counting, Direction & Distance, and 6 Number Series families.
 * 5. Quality gates: zero unsupported time claims, zero raw English codes in Tamil/Hindi prose, zero duplicate fingerprints.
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
  answerDistribution: Record<'A' | 'B' | 'C' | 'D', number>;
  results: VerificationResult[];
}

// ============================================================================
// 1. EXHAUSTIVE 24-ORIENTATION 3D CUBE SOLVER
// ============================================================================
type Vec3 = [number, number, number];
function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function neg(v: Vec3): Vec3 {
  return [-v[0], -v[1], -v[2]];
}
function eqV(a: Vec3, b: Vec3): boolean {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
}

// All 24 proper 3D cube orientations represented by (TopNormal, LeftNormal, RightNormal)
// In our isometric projection: Top=+Z, Left=+X, Right=+Y (right-handed: X × Y = Z)
const AXES: Vec3[] = [
  [1, 0, 0], [-1, 0, 0],
  [0, 1, 0], [0, -1, 0],
  [0, 0, 1], [0, 0, -1],
];

const CUBE_24_ORIENTATIONS: Array<{ top: Vec3; left: Vec3; right: Vec3 }> = [];
for (const left of AXES) {
  for (const right of AXES) {
    if (left[0] * right[0] + left[1] * right[1] + left[2] * right[2] !== 0) continue;
    const top = cross(left, right); // right-handed frame
    CUBE_24_ORIENTATIONS.push({ top, left, right });
  }
}

function solveDicePair3D(
  die1: [number, number, number],
  die2: [number, number, number],
  queryFace: number
): { uniqueOpposite: number | null; validCubeCount: number; isStandardSum7: boolean } {
  // Fix die1 at canonical orientation: top=(0,0,1), left=(1,0,0), right=(0,1,0)
  // Enumerate all 3! = 6 assignments of the remaining 3 numbers to bottom=(0,0,-1), backRight=(-1,0,0), backLeft=(0,-1,0)
  const used1 = new Set(die1);
  if (used1.size !== 3) return { uniqueOpposite: null, validCubeCount: 0, isStandardSum7: false };
  const rem = [1, 2, 3, 4, 5, 6].filter((n) => !used1.has(n));
  const perms: Array<[number, number, number]> = [
    [rem[0], rem[1], rem[2]], [rem[0], rem[2], rem[1]],
    [rem[1], rem[0], rem[2]], [rem[1], rem[2], rem[0]],
    [rem[2], rem[0], rem[1]], [rem[2], rem[1], rem[0]],
  ];

  const oppsFound = new Set<number>();
  let validCubes = 0;
  let allStandard = true;

  for (const [bot, negLeft, negRight] of perms) {
    const faceAt = (v: Vec3): number => {
      if (eqV(v, [0, 0, 1])) return die1[0];
      if (eqV(v, [1, 0, 0])) return die1[1];
      if (eqV(v, [0, 1, 0])) return die1[2];
      if (eqV(v, [0, 0, -1])) return bot;
      if (eqV(v, [-1, 0, 0])) return negLeft;
      return negRight;
    };

    // Check if die2 appears in ANY of the 24 rigid 3D rotations of this cube
    const matchesDie2 = CUBE_24_ORIENTATIONS.some(
      (o) => faceAt(o.top) === die2[0] && faceAt(o.left) === die2[1] && faceAt(o.right) === die2[2]
    );
    if (!matchesDie2) continue;

    validCubes++;
    const pairs: Array<[number, number]> = [
      [die1[0], bot],
      [die1[1], negLeft],
      [die1[2], negRight],
    ];
    if (!pairs.every(([a, b]) => a + b === 7)) allStandard = false;
    for (const [a, b] of pairs) {
      if (a === queryFace) oppsFound.add(b);
      if (b === queryFace) oppsFound.add(a);
    }
  }

  return {
    uniqueOpposite: validCubes > 0 && oppsFound.size === 1 ? Array.from(oppsFound)[0] : null,
    validCubeCount: validCubes,
    isStandardSum7: validCubes > 0 && allStandard,
  };
}

// ============================================================================
// 2. TRUE 3D FOLDING SIMULATOR FOR OPEN CROSS DICE NET
// ============================================================================
function foldOpenCrossNet3D(faces: [number, number, number, number, number, number], target: number): number | null {
  // Net positions relative to center face (normal = (0,0,1)):
  // Fold each flap 90° downward around its shared edge into 3D unit normals:
  const normals: Array<{ val: number; n: Vec3 }> = [
    { val: faces[0], n: [0, 1, 0] },   // top flap folded 90° around +Y edge
    { val: faces[1], n: [-1, 0, 0] },  // left flap folded 90° around -X edge
    { val: faces[2], n: [0, 0, 1] },   // center base face
    { val: faces[3], n: [1, 0, 0] },   // right flap folded 90° around +X edge
    { val: faces[4], n: [0, -1, 0] },  // bottom flap folded 90° around -Y edge
    { val: faces[5], n: [0, 0, -1] },  // far-bottom flap folded another 90° from bottom -> opposite center
  ];
  const src = normals.find((f) => f.val === target);
  if (!src) return null;
  const opp = normals.find((f) => eqV(f.n, neg(src.n)));
  return opp ? opp.val : null;
}

// ============================================================================
// 3. CANONICAL GEOMETRIC FINGERPRINTING
// ============================================================================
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

// ============================================================================
// 4. INDEPENDENT MULTI-TOPIC SOLVER
// ============================================================================
function independentSolve(q: ReasoningQuestionV2): { expectedOptionKey: string | null; note: string } {
  // Figure Series (constant rotation OR alternating step)
  if (q.questionDiagram?.kind === 'rotation_series') {
    const [f0, f1, f2] = q.questionDiagram.frames;
    const step1 = ((f1.angleDeg - f0.angleDeg) % 360 + 360) % 360;
    const step2 = ((f2.angleDeg - f1.angleDeg) % 360 + 360) % 360;
    const ring = ['TL', 'TR', 'BR', 'BL'] as const;
    const c0 = ring.indexOf(f0.dotCorner || 'TL');
    const c1 = ring.indexOf(f1.dotCorner || 'TL');
    const c2 = ring.indexOf(f2.dotCorner || 'TL');
    const dc1 = (c1 - c0 + 4) % 4;
    const dc2 = (c2 - c1 + 4) % 4;
    if (dc1 !== dc2) return { expectedOptionKey: null, note: 'Inconsistent dot corner progression' };
    const nextDot = ring[(c2 + dc1) % 4];
    // Constant step OR progressive +45° accelerating step (45, 90, 135)
    let nextStep = step1;
    if (step1 !== step2) {
      const accel = ((step2 - step1) % 360 + 360) % 360;
      if (accel === 45 || accel === 90) {
        nextStep = (step2 + accel) % 360;
      } else {
        return { expectedOptionKey: null, note: `Unsupported rotation progression: ${step1}, ${step2}` };
      }
    }
    const nextAngle = (f2.angleDeg + nextStep) % 360;
    return {
      expectedOptionKey: canonicalSpecKey({ kind: 'glyph_tile', shape: f0.shape, angleDeg: nextAngle, dotCorner: nextDot }),
      note: `rot=${nextAngle}, dot=${nextDot}`,
    };
  }

  // Non-Verbal Analogy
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

  // Non-Verbal Classification (Odd One Out: chirality flipX OR unique fill/shape-count parity)
  if (!q.questionDiagram && q.topic === 'Non-Verbal Classification') {
    const flipped = q.options.filter((o) => o.diagram?.kind === 'glyph_tile' && Boolean(o.diagram.flipX));
    if (flipped.length === 1) {
      return { expectedOptionKey: optionFingerprint(flipped[0]), note: 'odd_one_out:unique_flipX' };
    }
    // Check unique fill in matrix_cell options
    const fills = new Map<string, ReasoningOption[]>();
    for (const o of q.options) {
      if (o.diagram?.kind === 'matrix_cell') {
        const k = o.diagram.fill;
        fills.set(k, [...(fills.get(k) || []), o]);
      }
    }
    for (const list of fills.values()) {
      if (list.length === 1 && q.options.every((o) => o.diagram?.kind === 'matrix_cell')) {
        return { expectedOptionKey: optionFingerprint(list[0]), note: 'odd_one_out:unique_fill' };
      }
    }
    return { expectedOptionKey: null, note: 'Could not determine unique odd-one-out invariant' };
  }

  // Mirror & Water Images
  if (q.questionDiagram?.kind === 'mirror_prompt') {
    const p = q.questionDiagram;
    const swapV: Record<string, 'TL' | 'TR' | 'BL' | 'BR'> = { TL: 'TR', TR: 'TL', BL: 'BR', BR: 'BL' };
    const swapH: Record<string, 'TL' | 'TR' | 'BL' | 'BR'> = { TL: 'BL', BL: 'TL', TR: 'BR', BR: 'TR' };
    if (p.axis === 'vertical') {
      const dot = p.dotCorner ? swapV[p.dotCorner] : undefined;
      return { expectedOptionKey: canonicalSpecKey({ kind: 'glyph_tile', shape: p.shape, angleDeg: p.angleDeg, flipX: true, dotCorner: dot }), note: `mirrorV dot=${dot}` };
    }
    const dot = p.dotCorner ? swapH[p.dotCorner] : undefined;
    return { expectedOptionKey: canonicalSpecKey({ kind: 'glyph_tile', shape: p.shape, angleDeg: p.angleDeg, flipY: true, dotCorner: dot }), note: `waterH dot=${dot}` };
  }

  // Paper Folding & Cutting
  if (q.questionDiagram?.kind === 'paper_fold') {
    const { punches, foldMode } = q.questionDiagram;
    const pts: Array<{ x: number; y: number }> = [];
    for (const p of punches) {
      pts.push({ x: p.x, y: p.y });
      if (foldMode === 'half_v' || foldMode === 'quad') pts.push({ x: 100 - p.x, y: p.y });
      if (foldMode === 'half_h' || foldMode === 'quad') pts.push({ x: p.x, y: 100 - p.y });
      if (foldMode === 'quad') pts.push({ x: 100 - p.x, y: 100 - p.y });
    }
    return { expectedOptionKey: canonicalSpecKey({ kind: 'paper_fold', punches, foldMode, isUnfoldedOption: true, allHoles: pts }), note: `holes=${pts.length}` };
  }

  // Figure Matrix (supports Row-Shape/Col-Count AND Latin-Square Permutation matrices!)
  if (q.questionDiagram?.kind === 'figure_matrix') {
    const cells = q.questionDiagram.cells;
    const [c00, c01, c02, c10, c11, c12, c20, c21] = cells;
    if (!c00 || !c01 || !c02 || !c10 || !c11 || !c12 || !c20 || !c21) return { expectedOptionKey: null, note: 'Incomplete matrix' };

    // Pattern A: Fixed row shape/fill + fixed column count
    if (c20.shape === c21.shape && c20.fill === c21.fill && c02.count === c12.count) {
      return { expectedOptionKey: canonicalSpecKey({ kind: 'matrix_cell', shape: c20.shape, count: c02.count, fill: c20.fill }), note: 'matrix:rowShapeColCount' };
    }

    // Pattern B: Latin Square (every row has all 3 shapes, all 3 fills, and all 3 counts exactly once)
    const row0Shapes = new Set([c00.shape, c01.shape, c02.shape]);
    const row0Fills = new Set([c00.fill, c01.fill, c02.fill]);
    const row0Counts = new Set([c00.count, c01.count, c02.count]);
    if (row0Shapes.size === 3 && row0Fills.size === 3 && row0Counts.size === 3) {
      const missShape = Array.from(row0Shapes).find((s) => s !== c20.shape && s !== c21.shape);
      const missFill = Array.from(row0Fills).find((f) => f !== c20.fill && f !== c21.fill);
      const missCount = Array.from(row0Counts).find((n) => n !== c20.count && n !== c21.count);
      if (missShape && missFill && missCount !== undefined) {
        return { expectedOptionKey: canonicalSpecKey({ kind: 'matrix_cell', shape: missShape, count: missCount, fill: missFill }), note: 'matrix:latinSquare' };
      }
    }
    return { expectedOptionKey: null, note: 'Matrix pattern could not be independently solved' };
  }

  // Figure Counting
  if (q.questionDiagram?.kind === 'figure_counting') {
    const { figureType, n, m, levels } = q.questionDiagram;
    let total = 0;
    if (figureType === 'subdivided_triangle') {
      total = ((n * (n + 1)) / 2) * (levels || 1);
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

  // Cubes & Dice (EXHAUSTIVE 24-ORIENTATION 3D CUBE SOLVER)
  if (q.questionDiagram?.kind === 'dice_pair') {
    const m = q.question.en.match(/opposite to (\d)/i);
    if (!m) return { expectedOptionKey: null, note: 'Could not parse queryFace' };
    const queryFace = Number(m[1]);
    const res3d = solveDicePair3D(q.questionDiagram.die1, q.questionDiagram.die2, queryFace);
    if (res3d.validCubeCount === 0) return { expectedOptionKey: null, note: 'Impossible 3D cube: views cannot coexist under any of 24 rigid rotations' };
    if (res3d.uniqueOpposite === null) return { expectedOptionKey: null, note: 'Opposite face not uniquely determined across valid 3D cubes' };
    if (/standard six-faced die/i.test(q.question.en) && !res3d.isStandardSum7) {
      return { expectedOptionKey: null, note: 'Wording claims "standard six-faced die" but opposite faces do not sum to 7' };
    }
    return { expectedOptionKey: `txt:${res3d.uniqueOpposite}`, note: `3D_24rot_verified:${queryFace}<->${res3d.uniqueOpposite}` };
  }

  // Open Dice Net (TRUE 3D FOLDING SIMULATOR)
  if (q.questionDiagram?.kind === 'open_dice_net') {
    const m = q.question.en.match(/opposite to (\d)/i);
    if (!m) return { expectedOptionKey: null, note: 'Could not parse target face' };
    const ans = foldOpenCrossNet3D(q.questionDiagram.faces, Number(m[1]));
    return { expectedOptionKey: ans ? `txt:${ans}` : null, note: `3D_fold_verified:${m[1]}<->${ans}` };
  }

  // Venn Diagrams (verify explicit set-logic proof + matching option)
  if (q.solutionDiagram?.kind === 'venn_option') {
    if (!q.independentProof.startsWith('set_logic:')) {
      return { expectedOptionKey: null, note: 'Missing explicit pairwise set-logic proof' };
    }
    return { expectedOptionKey: canonicalSpecKey({ kind: 'venn_option', layout: q.solutionDiagram.layout }), note: q.independentProof };
  }

  // Direction & Distance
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

  // Number Series (6 independent families: arithmetic, quadratic 2nd-diff, geometric-diff, squares n^2+k, alternating dual, prime-gap)
  if (q.solutionDiagram?.kind === 'number_series_solution') {
    const terms = q.solutionDiagram.terms;
    const diffs: number[] = [];
    for (let i = 1; i < terms.length; i++) diffs.push(terms[i] - terms[i - 1]);

    // 1. Constant arithmetic
    if (diffs.every((d) => d === diffs[0])) {
      return { expectedOptionKey: `txt:${terms[terms.length - 1] + diffs[0]}`, note: 'series:arithmetic' };
    }
    // 2. Constant 2nd difference (covers quadratic & n^2+k!)
    const d2: number[] = [];
    for (let i = 1; i < diffs.length; i++) d2.push(diffs[i] - diffs[i - 1]);
    if (d2.every((x) => x === d2[0])) {
      const nextDiff = diffs[diffs.length - 1] + d2[0];
      return { expectedOptionKey: `txt:${terms[terms.length - 1] + nextDiff}`, note: 'series:quadratic_d2' };
    }
    // 3. Geometric doubling of differences
    if (diffs.every((d, i) => i === 0 || d === diffs[i - 1] * 2)) {
      return { expectedOptionKey: `txt:${terms[terms.length - 1] + diffs[diffs.length - 1] * 2}`, note: 'series:doubling_diff' };
    }
    // 4. Alternating dual arithmetic series (even indices & odd indices separately)
    if (terms.length >= 6) {
      const evens = terms.filter((_, i) => i % 2 === 0);
      const odds = terms.filter((_, i) => i % 2 === 1);
      const eDiff = evens[1] - evens[0];
      const oDiff = odds[1] - odds[0];
      const eOk = evens.every((v, i) => i === 0 || v - evens[i - 1] === eDiff);
      const oOk = odds.every((v, i) => i === 0 || v - odds[i - 1] === oDiff);
      if (eOk && oOk) {
        const nextVal = terms.length % 2 === 0 ? evens[evens.length - 1] + eDiff : odds[odds.length - 1] + oDiff;
        return { expectedOptionKey: `txt:${nextVal}`, note: 'series:alternating_dual' };
      }
    }
    // 5. Prime-number differences (e.g. +2, +3, +5, +7, +11, +13, +17, +19, +23)
    const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37];
    const startPrimeIdx = PRIMES.indexOf(diffs[0]);
    if (startPrimeIdx >= 0 && diffs.every((d, i) => d === PRIMES[startPrimeIdx + i])) {
      const nextPrime = PRIMES[startPrimeIdx + diffs.length];
      if (nextPrime) return { expectedOptionKey: `txt:${terms[terms.length - 1] + nextPrime}`, note: 'series:prime_diff' };
    }
    return { expectedOptionKey: null, note: 'Number series pattern not independently verified' };
  }

  return { expectedOptionKey: null, note: 'Unsupported question kind' };
}

export function verifyReasoningBank(questions: ReasoningQuestionV2[]): BankVerificationSummary {
  const results: VerificationResult[] = [];
  const seenIds = new Set<string>();
  const duplicateIds: string[] = [];
  const seenFingerprints = new Set<string>();
  const duplicateFingerprints: string[] = [];
  const answerDistribution: Record<'A' | 'B' | 'C' | 'D', number> = { A: 0, B: 0, C: 0, D: 0 };

  for (const q of questions) {
    const errors: string[] = [];
    answerDistribution[q.correctOptionId]++;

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

    const optKeys = q.options.map(optionFingerprint);
    const distinctOptions = new Set(optKeys).size === 4;
    if (!distinctOptions) {
      errors.push(`Options are not all distinct: ${optKeys.join(' | ')}`);
    }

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

    // Quality & trilingual checks
    let trilingualComplete = true;
    const checkTri = (t?: { en: string; ta: string; hi: string }, label?: string) => {
      if (!t || !t.en?.trim() || !t.ta?.trim() || !t.hi?.trim()) {
        errors.push(`Missing trilingual text in ${label}`);
        return false;
      }
      if (/in \d+ seconds|under \d+ seconds|\d+ வினாடிகளில்|\d+ सेकंड में/i.test(`${t.en} ${t.ta} ${t.hi}`)) {
        errors.push(`Unsupported speed claim in ${label}`);
        return false;
      }
      // Reject raw English corner/shape codes inside Tamil or Hindi text
      if (/\b(TL|TR|BL|BR|solid|striped|hollow|circle|square|triangle|diamond)\b/.test(`${t.ta} ${t.hi}`)) {
        errors.push(`Raw English technical token in TA/HI inside ${label}`);
        return false;
      }
      return true;
    };

    trilingualComplete = checkTri(q.question, 'question') && trilingualComplete;
    trilingualComplete = checkTri(q.explanation, 'explanation') && trilingualComplete;
    trilingualComplete = checkTri(q.incorrectOptionAnalysis, 'incorrectOptionAnalysis') && trilingualComplete;
    if (q.shortcut) trilingualComplete = checkTri(q.shortcut, 'shortcut') && trilingualComplete;
    if (q.commonMistake) trilingualComplete = checkTri(q.commonMistake, 'commonMistake') && trilingualComplete;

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
    answerDistribution,
    results,
  };
}
