"use client";

import React from 'react';
import type { GlyphShape, SvgDiagramSpec } from './schema';

const NAVY = '#0F172A';
const RED = '#D62927';
const GREEN = '#15803D';
const GOLD = '#E8B529';
const SLATE = '#64748B';

function renderGlyphPrimitives(
  shape: GlyphShape,
  angleDeg: number,
  flipX = false,
  flipY = false,
  dotCorner?: 'TL' | 'TR' | 'BL' | 'BR',
  accent = NAVY
) {
  const sx = flipX ? -1 : 1;
  const sy = flipY ? -1 : 1;
  const transform = `translate(50 50) scale(${sx} ${sy}) rotate(${angleDeg}) translate(-50 -50)`;
  const dotCoords = { TL: [24, 24], TR: [76, 24], BL: [24, 76], BR: [76, 76] };
  const dot = dotCorner ? dotCoords[dotCorner] : null;

  return (
    <g>
      <g transform={transform}>
      {shape === 'arrow' && (
        <>
          <line x1="50" y1="80" x2="50" y2="24" stroke={accent} strokeWidth="5" strokeLinecap="round" />
          <polygon points="50,14 34,36 66,36" fill={accent} />
          <line x1="50" y1="62" x2="68" y2="62" stroke={RED} strokeWidth="4" strokeLinecap="round" />
        </>
      )}
      {shape === 'L_hook' && (
        <>
          <path d="M 32 22 L 32 76 L 72 76" fill="none" stroke={accent} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="32" cy="22" r="6" fill={RED} />
          <rect x="64" y="68" width="14" height="14" rx="2" fill={accent} />
        </>
      )}
      {shape === 'flag' && (
        <>
          <line x1="34" y1="82" x2="34" y2="18" stroke={accent} strokeWidth="5" strokeLinecap="round" />
          <polygon points="36,20 78,34 36,48" fill={RED} stroke={accent} strokeWidth="2.5" />
          <circle cx="62" cy="68" r="7" fill="none" stroke={accent} strokeWidth="3.5" />
        </>
      )}
      {shape === 'tri_dot' && (
        <>
          <polygon points="50,18 22,76 78,76" fill="none" stroke={accent} strokeWidth="4.5" strokeLinejoin="round" />
          <line x1="50" y1="18" x2="50" y2="76" stroke={SLATE} strokeWidth="2" strokeDasharray="4 3" />
          <circle cx="38" cy="60" r="6.5" fill={RED} />
        </>
      )}
      {shape === 'half_circle' && (
        <>
          <path d="M 24 62 A 26 26 0 0 1 76 62 Z" fill={accent} />
          <circle cx="68" cy="30" r="6" fill={RED} />
        </>
      )}
      {shape === 'chevron_bar' && (
        <>
          <polyline points="28,68 50,24 72,68" fill="none" stroke={accent} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="50" y1="48" x2="76" y2="48" stroke={RED} strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="30" cy="34" r="5" fill={accent} />
        </>
      )}
      {shape === 'key_notch' && (
        <>
          <circle cx="34" cy="50" r="14" fill="none" stroke={accent} strokeWidth="5" />
          <line x1="48" y1="50" x2="80" y2="50" stroke={accent} strokeWidth="5" strokeLinecap="round" />
          <line x1="68" y1="50" x2="68" y2="66" stroke={RED} strokeWidth="4.5" strokeLinecap="round" />
          <line x1="78" y1="50" x2="78" y2="60" stroke={accent} strokeWidth="4" strokeLinecap="round" />
        </>
      )}
      {shape === 'pentagon_pin' && (
        <>
          <polygon points="50,18 76,38 66,72 34,72 24,38" fill="none" stroke={accent} strokeWidth="4.5" strokeLinejoin="round" />
          <line x1="50" y1="18" x2="50" y2="48" stroke={RED} strokeWidth="4" strokeLinecap="round" />
          <rect x="54" y="48" width="12" height="12" rx="2" fill={accent} />
        </>
      )}
      </g>
      {dot && <circle cx={dot[0]} cy={dot[1]} r="5.5" fill={RED} stroke="#FFFFFF" strokeWidth="1.5" />}
    </g>
  );
}

function renderMatrixCellShapes(
  shape: 'circle' | 'square' | 'triangle' | 'diamond',
  count: number,
  fill: 'none' | 'solid' | 'striped',
  xOffset = 0,
  yOffset = 0,
  cellSize = 100
) {
  const fillVal = fill === 'solid' ? NAVY : fill === 'striped' ? '#CBD5E1' : '#FFFFFF';
  const positions: Record<number, Array<[number, number]>> = {
    1: [[0.5, 0.5]],
    2: [[0.32, 0.5], [0.68, 0.5]],
    3: [[0.5, 0.28], [0.3, 0.68], [0.7, 0.68]],
    4: [[0.32, 0.32], [0.68, 0.32], [0.32, 0.68], [0.68, 0.68]],
  };
  const pts = positions[Math.min(4, Math.max(1, count))] || positions[1];
  const r = count >= 3 ? cellSize * 0.13 : cellSize * 0.17;

  return (
    <g>
      {pts.map(([px, py], i) => {
        const cx = xOffset + px * cellSize;
        const cy = yOffset + py * cellSize;
        if (shape === 'circle') {
          return <circle key={i} cx={cx} cy={cy} r={r} fill={fillVal} stroke={NAVY} strokeWidth="2.5" />;
        }
        if (shape === 'square') {
          return <rect key={i} x={cx - r} y={cy - r} width={r * 2} height={r * 2} rx="2" fill={fillVal} stroke={NAVY} strokeWidth="2.5" />;
        }
        if (shape === 'diamond') {
          return <polygon key={i} points={`${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`} fill={fillVal} stroke={NAVY} strokeWidth="2.5" />;
        }
        return <polygon key={i} points={`${cx},${cy - r} ${cx - r},${cy + r} ${cx + r},${cy + r}`} fill={fillVal} stroke={NAVY} strokeWidth="2.5" />;
      })}
    </g>
  );
}

function renderIsoDie(cx: number, cy: number, faces: [number, number, number], highlightNum?: number) {
  const [top, left, right] = faces;
  const s = 34;
  const dx = s * 0.866;
  const dy = s * 0.5;
  const topPts = `${cx},${cy - s} ${cx + dx},${cy - dy} ${cx},${cy} ${cx - dx},${cy - dy}`;
  const leftPts = `${cx - dx},${cy - dy} ${cx},${cy} ${cx},${cy + s} ${cx - dx},${cy + dy}`;
  const rightPts = `${cx},${cy} ${cx + dx},${cy - dy} ${cx + dx},${cy + dy} ${cx},${cy + s}`;

  const fColor = (n: number, def: string) => (highlightNum === n ? '#DCFCE7' : def);
  return (
    <g>
      <polygon points={topPts} fill={fColor(top, '#F8FAFC')} stroke={NAVY} strokeWidth="2.2" strokeLinejoin="round" />
      <polygon points={leftPts} fill={fColor(left, '#E2E8F0')} stroke={NAVY} strokeWidth="2.2" strokeLinejoin="round" />
      <polygon points={rightPts} fill={fColor(right, '#FFFFFF')} stroke={NAVY} strokeWidth="2.2" strokeLinejoin="round" />
      <text x={cx} y={cy - dy + 4} textAnchor="middle" fontSize="15" fontWeight="700" fill={NAVY}>{top}</text>
      <text x={cx - dx * 0.5} y={cy + dy * 0.7} textAnchor="middle" fontSize="15" fontWeight="700" fill={NAVY}>{left}</text>
      <text x={cx + dx * 0.5} y={cy + dy * 0.7} textAnchor="middle" fontSize="15" fontWeight="700" fill={NAVY}>{right}</text>
    </g>
  );
}

export function ReasoningSvgDiagram({
  spec,
  className = 'w-full h-auto',
  ariaLabel = 'Reasoning diagram',
}: {
  spec: SvgDiagramSpec;
  className?: string;
  ariaLabel?: string;
}) {
  if (spec.kind === 'glyph_tile') {
    return (
      <svg viewBox="0 0 100 100" className={className} role="img" aria-label={ariaLabel}>
        <rect x="4" y="4" width="92" height="92" rx="10" fill={spec.highlightSolution ? '#F0FDF4' : '#FFFFFF'} stroke={spec.highlightSolution ? GREEN : '#CBD5E1'} strokeWidth="2" />
        {renderGlyphPrimitives(spec.shape, spec.angleDeg, spec.flipX, spec.flipY, spec.dotCorner, spec.accentColor || NAVY)}
      </svg>
    );
  }

  if (spec.kind === 'rotation_series') {
    const totalFrames = spec.frames.length + 1;
    const w = totalFrames * 104 + 10;
    return (
      <svg viewBox={`0 0 ${w} 118`} className={className} role="img" aria-label={ariaLabel}>
        {spec.frames.map((f, i) => (
          <g key={i} transform={`translate(${8 + i * 104}, 10)`}>
            <rect x="2" y="2" width="92" height="92" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
            {renderGlyphPrimitives(f.shape, f.angleDeg, false, false, f.dotCorner)}
            <text x="48" y="106" textAnchor="middle" fontSize="10" fill={SLATE} fontWeight="600">Fig {i + 1}</text>
          </g>
        ))}
        <g transform={`translate(${8 + spec.frames.length * 104}, 10)`}>
          <rect
            x="2"
            y="2"
            width="92"
            height="92"
            rx="8"
            fill={spec.showSolutionFrame ? '#F0FDF4' : '#FEF2F2'}
            stroke={spec.showSolutionFrame ? GREEN : RED}
            strokeWidth="2.5"
            strokeDasharray={spec.showSolutionFrame ? undefined : '5 4'}
          />
          {spec.showSolutionFrame ? (
            renderGlyphPrimitives(spec.showSolutionFrame.shape, spec.showSolutionFrame.angleDeg, false, false, spec.showSolutionFrame.dotCorner, GREEN)
          ) : (
            <text x="48" y="60" textAnchor="middle" fontSize="34" fontWeight="800" fill={RED}>?</text>
          )}
          <text x="48" y="106" textAnchor="middle" fontSize="10" fill={spec.showSolutionFrame ? GREEN : RED} fontWeight="700">
            {spec.showSolutionFrame ? 'Answer' : 'Next (?)'}
          </text>
        </g>
      </svg>
    );
  }

  if (spec.kind === 'analogy_pair') {
    return (
      <svg viewBox="0 0 440 116" className={className} role="img" aria-label={ariaLabel}>
        <g transform="translate(8, 8)">
          <rect x="2" y="2" width="90" height="90" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
          {renderGlyphPrimitives(spec.a.shape, spec.a.angleDeg, spec.a.flipX, spec.a.flipY, spec.a.dotCorner)}
          <text x="47" y="106" textAnchor="middle" fontSize="9.5" fill={SLATE} fontWeight="700">Fig A</text>
        </g>
        <text x="108" y="58" textAnchor="middle" fontSize="20" fontWeight="800" fill={NAVY}>:</text>
        <g transform="translate(118, 8)">
          <rect x="2" y="2" width="90" height="90" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
          {renderGlyphPrimitives(spec.b.shape, spec.b.angleDeg, spec.b.flipX, spec.b.flipY, spec.b.dotCorner)}
          <text x="47" y="106" textAnchor="middle" fontSize="9.5" fill={SLATE} fontWeight="700">Fig B</text>
        </g>
        <text x="220" y="58" textAnchor="middle" fontSize="18" fontWeight="800" fill={RED}>::</text>
        <g transform="translate(232, 8)">
          <rect x="2" y="2" width="90" height="90" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
          {renderGlyphPrimitives(spec.c.shape, spec.c.angleDeg, spec.c.flipX, spec.c.flipY, spec.c.dotCorner)}
          <text x="47" y="106" textAnchor="middle" fontSize="9.5" fill={SLATE} fontWeight="700">Fig C</text>
        </g>
        <text x="332" y="58" textAnchor="middle" fontSize="20" fontWeight="800" fill={NAVY}>:</text>
        <g transform="translate(342, 8)">
          <rect
            x="2"
            y="2"
            width="90"
            height="90"
            rx="8"
            fill={spec.solutionD ? '#F0FDF4' : '#FEF2F2'}
            stroke={spec.solutionD ? GREEN : RED}
            strokeWidth="2.5"
            strokeDasharray={spec.solutionD ? undefined : '5 4'}
          />
          {spec.solutionD ? (
            renderGlyphPrimitives(spec.solutionD.shape, spec.solutionD.angleDeg, spec.solutionD.flipX, spec.solutionD.flipY, spec.solutionD.dotCorner, GREEN)
          ) : (
            <text x="47" y="60" textAnchor="middle" fontSize="32" fontWeight="800" fill={RED}>?</text>
          )}
          <text x="47" y="106" textAnchor="middle" fontSize="9.5" fill={spec.solutionD ? GREEN : RED} fontWeight="700">
            {spec.solutionD ? 'Answer' : 'Fig D (?)'}
          </text>
        </g>
      </svg>
    );
  }

  if (spec.kind === 'mirror_prompt') {
    const mirrorV: Record<string, 'TL' | 'TR' | 'BL' | 'BR'> = { TL: 'TR', TR: 'TL', BL: 'BR', BR: 'BL' };
    const mirrorH: Record<string, 'TL' | 'TR' | 'BL' | 'BR'> = { TL: 'BL', BL: 'TL', TR: 'BR', BR: 'TR' };
    if (spec.axis === 'vertical') {
      return (
        <svg viewBox="0 0 240 116" className={className} role="img" aria-label={ariaLabel}>
          <g transform="translate(10, 8)">
            <rect x="2" y="2" width="92" height="92" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
            {renderGlyphPrimitives(spec.shape, spec.angleDeg, false, false, spec.dotCorner)}
          </g>
          <line x1="120" y1="6" x2="120" y2="108" stroke={RED} strokeWidth="3" strokeDasharray="6 4" />
          <text x="120" y="114" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={RED}>MIRROR (M–N)</text>
          <g transform="translate(134, 8)">
            <rect x="2" y="2" width="92" height="92" rx="8" fill={spec.showSolution ? '#F0FDF4' : '#F8FAFC'} stroke={spec.showSolution ? GREEN : '#CBD5E1'} strokeWidth="2" strokeDasharray={spec.showSolution ? undefined : '4 3'} />
            {spec.showSolution ? (
              renderGlyphPrimitives(spec.shape, spec.angleDeg, true, false, spec.dotCorner ? mirrorV[spec.dotCorner] : undefined, GREEN)
            ) : (
              <text x="48" y="58" textAnchor="middle" fontSize="28" fontWeight="800" fill={SLATE}>?</text>
            )}
          </g>
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 140 220" className={className} role="img" aria-label={ariaLabel}>
        <g transform="translate(22, 6)">
          <rect x="2" y="2" width="92" height="92" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
          {renderGlyphPrimitives(spec.shape, spec.angleDeg, false, false, spec.dotCorner)}
        </g>
        <line x1="12" y1="110" x2="128" y2="110" stroke="#0284C7" strokeWidth="3" strokeDasharray="6 4" />
        <text x="70" y="106" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#0284C7">WATER SURFACE</text>
        <g transform="translate(22, 118)">
          <rect x="2" y="2" width="92" height="92" rx="8" fill={spec.showSolution ? '#F0FDF4' : '#F8FAFC'} stroke={spec.showSolution ? GREEN : '#CBD5E1'} strokeWidth="2" strokeDasharray={spec.showSolution ? undefined : '4 3'} />
          {spec.showSolution ? (
            renderGlyphPrimitives(spec.shape, spec.angleDeg, false, true, spec.dotCorner ? mirrorH[spec.dotCorner] : undefined, GREEN)
          ) : (
            <text x="48" y="58" textAnchor="middle" fontSize="28" fontWeight="800" fill={SLATE}>?</text>
          )}
        </g>
      </svg>
    );
  }

  if (spec.kind === 'paper_fold') {
    if (spec.isUnfoldedOption) {
      return (
        <svg viewBox="0 0 100 100" className={className} role="img" aria-label={ariaLabel}>
          <rect x="6" y="6" width="88" height="88" rx="6" fill="#FFFFFF" stroke={NAVY} strokeWidth="2.2" />
          {spec.showFoldLines && (
            <>
              <line x1="50" y1="6" x2="50" y2="94" stroke="#94A3B8" strokeWidth="1.2" strokeDasharray="3 3" />
              <line x1="6" y1="50" x2="94" y2="50" stroke="#94A3B8" strokeWidth="1.2" strokeDasharray="3 3" />
            </>
          )}
          {(spec.allHoles || []).map((h, i) => (
            <circle key={i} cx={6 + h.x * 0.88} cy={6 + h.y * 0.88} r="5.5" fill={RED} stroke={NAVY} strokeWidth="1.5" />
          ))}
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 260 106" className={className} role="img" aria-label={ariaLabel}>
        {/* Step 1: Full sheet + horizontal fold */}
        <g transform="translate(8, 8)">
          <rect x="0" y="0" width="70" height="70" rx="4" fill="#FFFFFF" stroke={NAVY} strokeWidth="2" />
          <line x1="0" y1="35" x2="70" y2="35" stroke={RED} strokeWidth="1.8" strokeDasharray="4 3" />
          <text x="35" y="86" textAnchor="middle" fontSize="9" fill={SLATE} fontWeight="600">1. Fold Top</text>
        </g>
        {/* Step 2: Half sheet + vertical fold */}
        <g transform="translate(94, 8)">
          <rect x="0" y="0" width="70" height="35" rx="3" fill="#F1F5F9" stroke={NAVY} strokeWidth="2" />
          <line x1="35" y1="0" x2="35" y2="35" stroke={RED} strokeWidth="1.8" strokeDasharray="4 3" />
          <text x="35" y="86" textAnchor="middle" fontSize="9" fill={SLATE} fontWeight="600">2. Fold Left</text>
        </g>
        {/* Step 3: Quarter sheet + punch holes */}
        <g transform="translate(180, 8)">
          <rect x="0" y="0" width="70" height="70" rx="4" fill="#FEF2F2" stroke={RED} strokeWidth="2" />
          {spec.punches.map((p, i) => (
            <circle key={i} cx={p.x * 1.4} cy={p.y * 1.4} r="6.5" fill={NAVY} />
          ))}
          <text x="35" y="86" textAnchor="middle" fontSize="9" fill={RED} fontWeight="700">3. Punch</text>
        </g>
      </svg>
    );
  }

  if (spec.kind === 'figure_matrix') {
    return (
      <svg viewBox="0 0 220 220" className={className} role="img" aria-label={ariaLabel}>
        <rect x="4" y="4" width="212" height="212" rx="8" fill="#FFFFFF" stroke={NAVY} strokeWidth="2.5" />
        {[0, 1, 2].map((r) =>
          [0, 1, 2].map((c) => {
            const idx = r * 3 + c;
            const cell = spec.cells[idx];
            const x = 4 + c * 70.6;
            const y = 4 + r * 70.6;
            const isMissing = idx === 8;
            return (
              <g key={idx}>
                <rect
                  x={x}
                  y={y}
                  width="70.6"
                  height="70.6"
                  fill={isMissing ? (spec.solutionCell ? '#F0FDF4' : '#FEF2F2') : '#FFFFFF'}
                  stroke="#CBD5E1"
                  strokeWidth="1.5"
                />
                {cell && renderMatrixCellShapes(cell.shape, cell.count, cell.fill, x, y, 70.6)}
                {isMissing && spec.solutionCell && renderMatrixCellShapes(spec.solutionCell.shape, spec.solutionCell.count, spec.solutionCell.fill, x, y, 70.6)}
                {isMissing && !spec.solutionCell && (
                  <text x={x + 35.3} y={y + 46} textAnchor="middle" fontSize="30" fontWeight="800" fill={RED}>?</text>
                )}
              </g>
            );
          })
        )}
      </svg>
    );
  }

  if (spec.kind === 'matrix_cell') {
    return (
      <svg viewBox="0 0 100 100" className={className} role="img" aria-label={ariaLabel}>
        <rect x="4" y="4" width="92" height="92" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
        {renderMatrixCellShapes(spec.shape, spec.count, spec.fill, 4, 4, 92)}
      </svg>
    );
  }

  if (spec.kind === 'figure_counting') {
    if (spec.figureType === 'subdivided_triangle') {
      const n = spec.n;
      const levels = spec.levels || 1;
      const lines = [];
      for (let i = 1; i < n; i++) {
        const bx = 20 + (i / n) * 160;
        lines.push(<line key={`v-${i}`} x1="100" y1="16" x2={bx} y2="128" stroke={spec.highlightSolution ? GREEN : NAVY} strokeWidth="2.4" />);
      }
      for (let lv = 1; lv < levels; lv++) {
        const frac = lv / levels;
        const y = 16 + frac * (128 - 16);
        const lx = 100 - frac * 80;
        const rx = 100 + frac * 80;
        lines.push(<line key={`h-${lv}`} x1={lx} y1={y} x2={rx} y2={y} stroke={RED} strokeWidth="2.2" />);
      }
      return (
        <svg viewBox="0 0 200 144" className={className} role="img" aria-label={ariaLabel}>
          <polygon points="100,16 20,128 180,128" fill={spec.highlightSolution ? '#F0FDF4' : '#FFFFFF'} stroke={NAVY} strokeWidth="2.8" strokeLinejoin="round" />
          {lines}
          {spec.highlightSolution &&
            Array.from({ length: n }).map((_, i) => (
              <text key={i} x={20 + ((i + 0.5) / n) * 160} y="122" textAnchor="middle" fontSize="11" fontWeight="800" fill={RED}>
                {i + 1}
              </text>
            ))}
        </svg>
      );
    }
    const cols = spec.n;
    const rows = spec.m || spec.n;
    const cw = 120 / cols;
    const ch = 120 / rows;
    return (
      <svg viewBox="0 0 160 150" className={className} role="img" aria-label={ariaLabel}>
        <g transform="translate(20, 14)">
          <rect x="0" y="0" width="120" height="120" fill={spec.highlightSolution ? '#F0FDF4' : '#FFFFFF'} stroke={NAVY} strokeWidth="2.6" />
          {Array.from({ length: cols - 1 }).map((_, i) => (
            <line key={`c-${i}`} x1={(i + 1) * cw} y1="0" x2={(i + 1) * cw} y2="120" stroke={NAVY} strokeWidth="2" />
          ))}
          {Array.from({ length: rows - 1 }).map((_, i) => (
            <line key={`r-${i}`} x1="0" y1={(i + 1) * ch} x2="120" y2={(i + 1) * ch} stroke={NAVY} strokeWidth="2" />
          ))}
        </g>
      </svg>
    );
  }

  if (spec.kind === 'open_dice_net') {
    const [top, left, center, right, bottom, farBottom] = spec.faces;
    const hl = new Set(spec.highlightPair || []);
    const cells: Array<{ x: number; y: number; val: number }> = [
      { x: 64, y: 10, val: top },
      { x: 24, y: 50, val: left },
      { x: 64, y: 50, val: center },
      { x: 104, y: 50, val: right },
      { x: 64, y: 90, val: bottom },
      { x: 64, y: 130, val: farBottom },
    ];
    return (
      <svg viewBox="0 0 168 180" className={className} role="img" aria-label={ariaLabel}>
        {cells.map((c, idx) => {
          const isHl = hl.has(c.val);
          return (
            <g key={idx}>
              <rect
                x={c.x}
                y={c.y}
                width="40"
                height="40"
                rx="4"
                fill={isHl ? '#DCFCE7' : '#FFFFFF'}
                stroke={isHl ? GREEN : NAVY}
                strokeWidth={isHl ? '2.8' : '2.2'}
              />
              <text x={c.x + 20} y={c.y + 26} textAnchor="middle" fontSize="16" fontWeight="800" fill={isHl ? GREEN : NAVY}>
                {c.val}
              </text>
            </g>
          );
        })}
      </svg>
    );
  }

  if (spec.kind === 'dice_pair') {
    return (
      <svg viewBox="0 0 240 120" className={className} role="img" aria-label={ariaLabel}>
        {renderIsoDie(66, 62, spec.die1, spec.solutionOppositePair?.[0])}
        {renderIsoDie(174, 62, spec.die2, spec.solutionOppositePair?.[1])}
        <text x="66" y="114" textAnchor="middle" fontSize="10" fill={SLATE} fontWeight="700">Position I</text>
        <text x="174" y="114" textAnchor="middle" fontSize="10" fill={SLATE} fontWeight="700">Position II</text>
      </svg>
    );
  }

  if (spec.kind === 'venn_option') {
    return (
      <svg viewBox="0 0 120 90" className={className} role="img" aria-label={ariaLabel}>
        <rect x="2" y="2" width="116" height="86" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.8" />
        {spec.layout === 'nested_3' && (
          <>
            <circle cx="60" cy="45" r="34" fill="#EFF6FF" stroke={NAVY} strokeWidth="2" />
            <circle cx="60" cy="48" r="22" fill="#FEF2F2" stroke={RED} strokeWidth="2" />
            <circle cx="60" cy="51" r="11" fill="#DCFCE7" stroke={GREEN} strokeWidth="2" />
          </>
        )}
        {spec.layout === 'disjoint_3' && (
          <>
            <circle cx="28" cy="45" r="16" fill="#EFF6FF" stroke={NAVY} strokeWidth="2" />
            <circle cx="60" cy="45" r="16" fill="#FEF2F2" stroke={RED} strokeWidth="2" />
            <circle cx="92" cy="45" r="16" fill="#DCFCE7" stroke={GREEN} strokeWidth="2" />
          </>
        )}
        {spec.layout === 'two_in_one' && (
          <>
            <circle cx="60" cy="45" r="34" fill="#EFF6FF" stroke={NAVY} strokeWidth="2" />
            <circle cx="44" cy="45" r="13" fill="#FEF2F2" stroke={RED} strokeWidth="2" />
            <circle cx="76" cy="45" r="13" fill="#DCFCE7" stroke={GREEN} strokeWidth="2" />
          </>
        )}
        {spec.layout === 'subset_with_overlap' && (
          <>
            {/* Outer set (e.g., Women) containing inner subset (e.g., Mothers), with third set (e.g., Postal Assistants) overlapping both */}
            <circle cx="44" cy="45" r="28" fill="#EFF6FF" stroke={NAVY} strokeWidth="2.2" />
            <circle cx="40" cy="45" r="14" fill="#FEF2F2" stroke={RED} strokeWidth="2" />
            <circle cx="76" cy="45" r="22" fill="none" stroke={GREEN} strokeWidth="2.4" />
          </>
        )}
        {spec.layout === 'all_overlap' && (
          <>
            <circle cx="47" cy="36" r="19" fill="none" stroke={NAVY} strokeWidth="2.2" />
            <circle cx="73" cy="36" r="19" fill="none" stroke={RED} strokeWidth="2.2" />
            <circle cx="60" cy="56" r="19" fill="none" stroke={GREEN} strokeWidth="2.2" />
          </>
        )}
      </svg>
    );
  }

  if (spec.kind === 'direction_route') {
    let x = 0;
    let y = 0;
    const pts: Array<[number, number]> = [[0, 0]];
    for (const seg of spec.segments) {
      if (seg.dir === 'N') y -= seg.dist;
      if (seg.dir === 'S') y += seg.dist;
      if (seg.dir === 'E') x += seg.dist;
      if (seg.dir === 'W') x -= seg.dist;
      pts.push([x, y]);
    }
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const span = Math.max(maxX - minX, maxY - minY, 1);
    const scale = 110 / span;
    const mapPt = ([px, py]: [number, number]): [number, number] => [
      45 + (px - minX) * scale,
      25 + (py - minY) * scale,
    ];
    const mPts = pts.map(mapPt);
    const start = mPts[0];
    const end = mPts[mPts.length - 1];

    return (
      <svg viewBox="0 0 210 160" className={className} role="img" aria-label={ariaLabel}>
        <rect x="2" y="2" width="206" height="156" rx="10" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
        <text x="190" y="20" textAnchor="middle" fontSize="10" fontWeight="800" fill={SLATE}>N ↑</text>
        {mPts.slice(0, -1).map((p, i) => (
          <line key={i} x1={p[0]} y1={p[1]} x2={mPts[i + 1][0]} y2={mPts[i + 1][1]} stroke={NAVY} strokeWidth="3" strokeLinecap="round" />
        ))}
        {spec.showResultant && (
          <line x1={start[0]} y1={start[1]} x2={end[0]} y2={end[1]} stroke={GREEN} strokeWidth="2.8" strokeDasharray="5 4" />
        )}
        <circle cx={start[0]} cy={start[1]} r="5" fill={RED} />
        <circle cx={end[0]} cy={end[1]} r="5" fill={GREEN} />
        <text x={start[0] - 8} y={start[1] + 14} fontSize="9.5" fontWeight="700" fill={RED}>Start</text>
        <text x={end[0] + 6} y={end[1] + 4} fontSize="9.5" fontWeight="700" fill={GREEN}>End</text>
      </svg>
    );
  }

  if (spec.kind === 'number_series_solution') {
    const all = [...spec.terms, spec.answer];
    const stepW = 54;
    const w = all.length * stepW + 24;
    return (
      <svg viewBox={`0 0 ${w} 86`} className={className} role="img" aria-label={ariaLabel}>
        {all.map((num, i) => {
          const isAns = i === all.length - 1;
          const x = 12 + i * stepW;
          return (
            <g key={i}>
              <rect x={x} y="34" width="42" height="32" rx="6" fill={isAns ? '#DCFCE7' : '#FFFFFF'} stroke={isAns ? GREEN : '#CBD5E1'} strokeWidth="2" />
              <text x={x + 21} y="55" textAnchor="middle" fontSize="13" fontWeight="800" fill={isAns ? GREEN : NAVY}>{num}</text>
              {i < spec.diffs.length && (
                <>
                  <path d={`M ${x + 24} 32 Q ${x + 48} 12 ${x + stepW + 18} 32`} fill="none" stroke={RED} strokeWidth="1.6" />
                  <text x={x + 48} y="16" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={RED}>{spec.diffs[i]}</text>
                </>
              )}
            </g>
          );
        })}
      </svg>
    );
  }

  return null;
}
