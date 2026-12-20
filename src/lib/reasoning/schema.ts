/**
 * Anjalkaran Academy 2.0 — Canonical Trilingual Reasoning Question Schema (RRB99 Standard).
 * One shared canonical question ID across English, Tamil, and Hindi variants.
 * Diagrams are rendered deterministically from structured SVG specs (zero static coaching images).
 */

export type ReasoningExamCode = 'PA' | 'IP' | 'GROUP B' | 'MTS' | 'POSTMAN';
export type ReasoningDifficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type ReasoningQuestionFormat = 'PICTORIAL_2X2' | 'DIAGRAM_TEXT_OPTIONS' | 'TEXT_WITH_VISUAL_SOLUTION';

export interface TrilingualText {
  en: string;
  ta: string;
  hi: string;
}

export type SvgDiagramSpec =
  | {
      kind: 'glyph_tile';
      shape: 'arrow' | 'L_hook' | 'flag' | 'tri_dot' | 'half_circle';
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
      frames: Array<{ shape: 'arrow' | 'L_hook' | 'flag' | 'tri_dot'; angleDeg: number; dotCorner?: 'TL' | 'TR' | 'BL' | 'BR' }>;
      stepDeg?: number;
      showSolutionFrame?: { shape: 'arrow' | 'L_hook' | 'flag' | 'tri_dot'; angleDeg: number; dotCorner?: 'TL' | 'TR' | 'BL' | 'BR' };
    }
  | {
      kind: 'mirror_prompt';
      shape: 'arrow' | 'L_hook' | 'flag' | 'tri_dot';
      angleDeg: number;
      dotCorner?: 'TL' | 'TR' | 'BL' | 'BR';
      axis: 'vertical' | 'horizontal';
      showSolution?: boolean;
    }
  | {
      kind: 'paper_fold';
      punches: Array<{ x: number; y: number; r?: number }>; // normalized in top-left quadrant [0..50, 0..50]
      foldMode: 'quad' | 'half_v' | 'half_h';
      isUnfoldedOption?: boolean;
      allHoles?: Array<{ x: number; y: number }>; // [0..100, 0..100]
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
      figureType: 'subdivided_triangle' | 'grid_squares';
      n: number;
      m?: number;
      highlightSolution?: boolean;
    }
  | {
      kind: 'dice_pair';
      die1: [number, number, number]; // [top, left, right]
      die2: [number, number, number];
      solutionOppositePair?: [number, number];
    }
  | {
      kind: 'venn_option';
      layout: 'nested_3' | 'disjoint_3' | 'two_in_one' | 'chain_overlap' | 'all_overlap';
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
  difficulty: ReasoningDifficulty;
  questionType: ReasoningQuestionFormat;
  question: TrilingualText;
  options: [ReasoningOption, ReasoningOption, ReasoningOption, ReasoningOption];
  correctOptionId: 'A' | 'B' | 'C' | 'D';
  explanation: TrilingualText;
  incorrectOptionAnalysis: TrilingualText;
  solutionSteps: TrilingualText[];
  shortcut?: TrilingualText;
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
