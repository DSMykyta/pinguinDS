/**
 * ╔══════════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE ROW HINTS                                                                               ║
 * ╠══════════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Композиція незалежних розрахунків.                                                              ║
 * ║ ЗАЛЕЖНОСТІ: Nutrient Mass Share, Essential Amino Acids, Nutrition Quality.                                                      ║
 * ║ ПУБЛІЧНИЙ API: getTableRowHints().                                                                           ║
 * ║ ПРИНЦИП: Похідні дані snapshot, без DOM, сховища чи експорту.                                                ║
 * ╚══════════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { safetyRows } from '../../core/product-safety.js';
import { getNutrientMassShares } from './nutrient-mass-share.js';
import { getAminoAcidHint } from './essential-amino-acids.js';
import { getNutritionQualityHints } from './nutrition-quality.js';

export function getTableRowHints(entries, capabilities, language) {
  const shares = capabilities.nutrientMassShare ? getNutrientMassShares(entries, capabilities, language) : new Map();
  const quality = capabilities.nutritionQualityHints ? getNutritionQualityHints(entries, capabilities, language) : new Map();
  const safety = safetyRows(entries);
  const hints = new Map();
  for (const entry of entries) {
    const data = entry.kind === 'data' && entry.layout === 'two';
    const massShare = data ? shares.get(entry.id) ?? '' : '';
    const amino = data && capabilities.essentialAminoAcidHints ? getAminoAcidHint(entry.name) : '';
    const checks = [...(safety.get(entry.id)??[]).map(hit=>({label:hit.level==='prohibited'?'P0 BLOCK':'P0 REVIEW',detail:hit.reason,tone:hit.level==='prohibited'?'danger':'warning'})),...(quality.get(entry.id)??[])];
    const uniqueChecks = [...new Map(checks.map(h=>[h.label,h])).values()];
    for (const hint of uniqueChecks) if(hint.label.startsWith('P0 ')) hint.detail=checks.filter(h=>h.label===hint.label).map(h=>h.detail).join('\n');
    if (massShare || amino || checks.length) hints.set(entry.id, { massShare, essential: Boolean(amino), amino, checks:uniqueChecks });
  }
  return hints;
}
