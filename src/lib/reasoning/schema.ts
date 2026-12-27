/**
 * Anjalkaran Academy 2.0 — Canonical Trilingual Reasoning Question Schema (RRB99 Standard — 1,000Q Bank).
 * One shared canonical question ID across English, Tamil, and Hindi variants.
 * Diagrams are rendered deterministically from structured SVG specs (zero static coaching images).
 */

export type ReasoningExamCode = 'PA' | 'IP' | 'GROUP B' | 'MTS' | 'POSTMAN';
export type ReasoningDifficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type ReasoningQuestionFormat = 'PICTORIAL_2X2' | 'DIAGRAM_TEXT_OPTIONS' | 'TEXT_WITH_VISUAL_SOLUTION';

export type GlyphShape =
  | 'arrow'
  | 'L_hook'
  | 'flag'
  | 'tri_dot'
  | 'half_circle'
  | 'chevron_bar'
  | 'key_notch'
  | 'pentagon_pin';

export interface TrilingualText {
  en: string;
  ta: string;
  hi: string;
}

export type SvgDiagramSpec =
  | {
      kind: 'glyph_tile';
      shape: GlyphShape;
      angleDeg: number;
      flipX?: boolean;
      flipY?: boolean;
      dotCorner?: 'TL' | 'TR' | 'BL' | 'BR';
      accentColor?: string;
      highlightSolution?: boolean;
      caption?: string;
    }
  | {
      kind: 'rotation_series';
      frames: Array<{ shape: GlyphShape; angleDeg: number; dotCorner?: 'TL' | 'TR' | 'BL' | 'BR' }>;
      stepDeg?: number;
      showSolutionFrame?: { shape: GlyphShape; angleDeg: number; dotCorner?: 'TL' | 'TR' | 'BL' | 'BR' };
    }
  | {
      kind: 'analogy_pair';
      a: { shape: GlyphShape; angleDeg: number; flipX?: boolean; flipY?: boolean; dotCorner?: 'TL' | 'TR' | 'BL' | 'BR' };
      b: { shape: GlyphShape; angleDeg: number; flipX?: boolean; flipY?: boolean; dotCorner?: 'TL' | 'TR' | 'BL' | 'BR' };
      c: { shape: GlyphShape; angleDeg: number; flipX?: boolean; flipY?: boolean; dotCorner?: 'TL' | 'TR' | 'BL' | 'BR' };
      solutionD?: { shape: GlyphShape; angleDeg: number; flipX?: boolean; flipY?: boolean; dotCorner?: 'TL' | 'TR' | 'BL' | 'BR' };
    }
  | {
      kind: 'mirror_prompt';
      shape: GlyphShape;
      angleDeg: number;
      dotCorner?: 'TL' | 'TR' | 'BL' | 'BR';
      axis: 'vertical' | 'horizontal';
      showSolution?: boolean;
    }
  | {
      kind: 'paper_fold';
      punches: Array<{ x: number; y: number; r?: number }>;
      foldMode: 'quad' | 'half_v' | 'half_h';
      isUnfoldedOption?: boolean;
      allHoles?: Array<{ x: number; y: number }>;
      showFoldLines?: boolean;
    }
  | {
      kind: 'figure_matrix';
      cells: Array<{ shape: 'circle' | 'square' | 'triangle' | 'diamond'; count: number; fill: 'none' | 'solid' | 'striped' } | null>;
      solutionCell?: { shape: 'circle' | 'square' | 'triangle' | 'diamond'; count: number; fill: 'none' | 'solid' | 'striped' };
    }
  | {
      kind: 'matrix_cell';
      shape: 'circle' | 'square' | 'triangle' | 'diamond';
      count: number;
      fill: 'none' | 'solid' | 'striped';
    }
  | {
      kind: 'figure_counting';
      figureType: 'subdivided_triangle' | 'grid_squares' | 'rect_grid';
      n: number;
      m?: number;
      levels?: number;
      highlightSolution?: boolean;
    }
  | {
      kind: 'dice_pair';
      die1: [number, number, number];
      die2: [number, number, number];
      solutionOppositePair?: [number, number];
    }
  | {
      kind: 'open_dice_net';
      // Cross net: [top, left, center, right, bottom, farBottom]
      // Opposite pairs: (top, bottom), (left, right), (center, farBottom)
      faces: [number, number, number, number, number, number];
      highlightPair?: [number, number];
    }
  | {
      kind: 'venn_option';
      layout: 'nested_3' | 'disjoint_3' | 'two_in_one' | 'subset_with_overlap' | 'all_overlap' | 'chain_overlap';
      labels?: [string, string, string];
    }
  | {
      kind: 'direction_route';
      segments: Array<{ dir: 'N' | 'E' | 'S' | 'W'; dist: number }>;
      showResultant?: boolean;
    }
  | {
      kind: 'number_series_solution';
      terms: number[];
      diffs: string[];
      answer: number;
    };

export interface ReasoningOption {
  id: 'A' | 'B' | 'C' | 'D';
  text?: TrilingualText;
  diagram?: SvgDiagramSpec;
}

export interface ReasoningQuestionV2 {
  id: string;
  examCategories: ReasoningExamCode[];
  subject: 'Reasoning & Analytical Ability';
  topic: string;
  subtopic: string;
  generatorFamily?: string;
  batchId?: string;
  difficulty: ReasoningDifficulty;
  questionType: ReasoningQuestionFormat;
  question: TrilingualText;
  options: [ReasoningOption, ReasoningOption, ReasoningOption, ReasoningOption];
  correctOptionId: 'A' | 'B' | 'C' | 'D';
  explanation: TrilingualText;
  incorrectOptionAnalysis: TrilingualText;
  solutionSteps: TrilingualText[];
  shortcut?: TrilingualText;
  commonMistake?: TrilingualText;
  questionDiagram?: SvgDiagramSpec;
  solutionDiagram?: SvgDiagramSpec;
  provenance: 'MODEL_QUESTION' | 'VERIFIED_PYQ';
  sourceReference: string;
  verificationStatus: 'VERIFIED_INDEPENDENT' | 'PENDING_REVIEW';
  independentProof: string;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  version: number;
  createdAt: string;
}

/** Public formal-exam safe projection (zero answer/solution leakage pre-submission). */
export interface ReasoningExamItemPublic {
  id: string;
  topic: string;
  subtopic: string;
  difficulty: ReasoningDifficulty;
  questionType: ReasoningQuestionFormat;
  question: TrilingualText;
  options: [ReasoningOption, ReasoningOption, ReasoningOption, ReasoningOption];
  questionDiagram?: SvgDiagramSpec;
  provenance: 'MODEL_QUESTION' | 'VERIFIED_PYQ';
}
