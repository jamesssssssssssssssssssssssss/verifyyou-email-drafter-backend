// VerifyYou Email Drafter - Sales Materials (live from Google Sheets)
// Fetches sales materials from a shared Google Sheet so VAs can update without code changes

export interface SalesMaterial {
  name: string;
  link: string;
  industries: string[];  // normalized lowercase, e.g. ['general', 'market_research']
  type: string;          // normalized lowercase, e.g. 'deck', 'one_pager', 'folder'
}

// ── Cache ──────────────────────────────────────
let cachedMaterials: SalesMaterial[] = [];
let cacheTimestamp = 0;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

// ── Fetch from Google Sheets ───────────────────
export async function fetchSalesMaterials(sheetId?: string): Promise<SalesMaterial[]> {
  const id = sheetId || process.env.GOOGLE_SHEET_ID;
  if (!id) {
    console.warn('⚠️  GOOGLE_SHEET_ID not configured — skipping sales materials');
    return [];
  }

  // Return cache if still fresh
  if (cachedMaterials.length > 0 && Date.now() - cacheTimestamp < CACHE_TTL_MS) {
    return cachedMaterials;
  }

  try {
    const url = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv`;
    console.log('📄 Fetching sales materials from Google Sheets...');

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Google Sheets returned ${response.status}: ${response.statusText}`);
    }

    const csvText = await response.text();
    const materials = parseCsv(csvText);

    cachedMaterials = materials;
    cacheTimestamp = Date.now();
    console.log(`✅ Fetched ${materials.length} sales materials from Google Sheets`);

    return materials;
  } catch (error) {
    console.warn('⚠️  Failed to fetch sales materials:', error instanceof Error ? error.message : error);
    // Return stale cache if available, otherwise empty
    return cachedMaterials.length > 0 ? cachedMaterials : [];
  }
}

// ── CSV Parser ─────────────────────────────────
function parseCsv(csv: string): SalesMaterial[] {
  const lines = csv.split('\n').filter(line => line.trim());
  if (lines.length < 2) return []; // need header + at least one row

  // Skip header row
  const rows = lines.slice(1);
  const materials: SalesMaterial[] = [];

  for (const row of rows) {
    const fields = parseCsvRow(row);
    if (fields.length < 2) continue;

    const name = fields[0]?.trim() || '';
    const link = fields[1]?.trim() || '';
    const industryRaw = fields[2]?.trim() || '';
    const typeRaw = fields[3]?.trim() || '';

    // Skip rows with no name or no link
    if (!name || !link) continue;

    const industries = industryRaw
      ? industryRaw.split(',').map(i => normalizeValue(i.trim())).filter(Boolean)
      : ['general'];

    const type = typeRaw ? normalizeValue(typeRaw) : '';

    materials.push({ name, link, industries, type });
  }

  return materials;
}

// Parse a single CSV row, handling quoted fields with commas
function parseCsvRow(row: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < row.length; i++) {
    const char = row[i];

    if (char === '"') {
      if (inQuotes && row[i + 1] === '"') {
        current += '"';
        i++; // skip escaped quote
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      fields.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  fields.push(current);
  return fields;
}

// Normalize "Market Research" → "market_research", "One pager" → "one_pager"
function normalizeValue(value: string): string {
  return value.toLowerCase().replace(/\s+/g, '_');
}

// ── Industry Detection ─────────────────────────
export function detectIndustry(
  threadSummary: string,
  contactSummary?: string,
  companyName?: string
): string[] {
  const text = [threadSummary, contactSummary || '', companyName || ''].join(' ').toLowerCase();
  const detected: string[] = [];

  const industryKeywords: Record<string, string[]> = {
    ticketing: ['ticket', 'ticketing', 'concert', 'event', 'venue', 'artist', 'scalp', 'fan', 'live nation', 'ticketmaster', 'stubhub'],
    market_research: ['survey', 'research', 'panel', 'respondent', 'insight', 'data quality', 'sample', 'qualtrics', 'dynata'],
    data_labeling: ['labeling', 'labelling', 'annotation', 'training data', 'ai data', 'machine learning data'],
    dating: ['dating', 'catfish', 'fake profile', 'romance', 'match', 'bumble', 'hinge', 'tinder'],
    gaming: ['gaming', 'game', 'cheating', 'multi-account', 'smurf'],
  };

  for (const [industry, keywords] of Object.entries(industryKeywords)) {
    if (keywords.some(kw => text.includes(kw))) {
      detected.push(industry);
    }
  }

  return detected.length > 0 ? detected : ['general'];
}

// ── Filter Relevant Materials ──────────────────
export function getRelevantMaterials(
  materials: SalesMaterial[],
  industries: string[]
): SalesMaterial[] {
  // Include materials that match any detected industry, plus 'general' ones
  const targetIndustries = new Set([...industries, 'general']);

  return materials.filter(m =>
    m.industries.some(ind => targetIndustries.has(ind))
  );
}

// ── Format for Prompt ──────────────────────────
export function formatMaterialsForPrompt(materials: SalesMaterial[]): string {
  if (materials.length === 0) return '';

  const lines = materials.map(m => {
    const typeLabel = m.type ? ` (${m.type})` : '';
    return `- ${m.name}${typeLabel}: ${m.link}`;
  });

  return `## AVAILABLE SALES MATERIALS\nIMPORTANT: When you reference a material in the email, you MUST include the actual URL as a clickable link — never write "[link]" or placeholder text. Use the full URL from the list below.\n${lines.join('\n')}`;
}
