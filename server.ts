import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const app = express();
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowed = new Set(['https://localhost', 'http://localhost', 'capacitor://localhost']);
  if (!origin || allowed.has(origin)) {
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  next();
});
app.use(express.json({ limit: '25mb' }));

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please set it in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizeMimeType(mimeType: string | undefined, fallback: string): string {
  const base = (mimeType || fallback).split(';')[0].trim().toLowerCase();
  return base || fallback;
}

function isDailyQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    msg.includes('Quota exceeded') ||
    msg.includes('free_tier') ||
    msg.includes('per day') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('429')
  );
}

function isRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('DEADLINE_EXCEEDED')
  );
}

function shouldFallbackModel(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    isDailyQuotaError(err) ||
    isRetryableError(err) ||
    msg.includes('404') ||
    msg.includes('NOT_FOUND')
  );
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      // Do not sleep/retry when daily quota is exhausted
      if (attempt < maxRetries && isRetryableError(err) && !isDailyQuotaError(err)) {
        const delayMs = 700 * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, delayMs));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

async function generateWithFallback(
  ai: GoogleGenAI,
  request: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>,
  primaryModel = 'gemini-4-hydrogen',
  fallbackModel = 'gemini-3.1-flash-lite'
) {
  try {
    return await withRetry(() =>
      ai.models.generateContent({
        ...request,
        model: primaryModel,
      })
    );
  } catch (primaryErr) {
    if (!shouldFallbackModel(primaryErr) || primaryModel === fallbackModel) {
      throw primaryErr;
    }
    return await withRetry(() =>
      ai.models.generateContent({
        ...request,
        model: fallbackModel,
      })
    );
  }
}

function extractJson<T>(rawText: string | undefined, fallback: T): T {
  const cleaned = (rawText ?? '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) return fallback;
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const startObj = cleaned.indexOf('{');
    const endObj = cleaned.lastIndexOf('}');
    if (startObj >= 0 && endObj > startObj) {
      try {
        return JSON.parse(cleaned.slice(startObj, endObj + 1)) as T;
      } catch {
        return fallback;
      }
    }
    return fallback;
  }
}

const MEAL_ITEM_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.STRING,
      description: 'Brief 2 to 6 word label of the detected product or meal. No barcode digits, no ingredient lists, no reasoning, no self-corrections.',
    },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: {
            type: Type.STRING,
            description:
              'Clean concise food or brand + product name only (max 5 words). Never include barcode numbers, mineral breakdowns, parenthetical specs, or self-corrections.',
          },
          servingLabel: {
            type: Type.STRING,
            description: 'Short serving size label only, e.g. 100g, 500ml, 1 bowl (250g). Max 24 chars.',
          },
          calories: { type: Type.NUMBER },
          protein: { type: Type.NUMBER, description: 'Grams of protein' },
          carbs: { type: Type.NUMBER, description: 'Grams of carbohydrates' },
          fat: { type: Type.NUMBER, description: 'Grams of total fat' },
          sugar: { type: Type.NUMBER, description: 'Grams of sugar' },
          sodium: { type: Type.NUMBER, description: 'Milligrams of sodium' },
          fiber: { type: Type.NUMBER, description: 'Grams of dietary fiber' },
          saturatedFat: { type: Type.NUMBER, description: 'Grams of saturated fat' },
          unsaturatedFat: { type: Type.NUMBER, description: 'Grams of unsaturated fat' },
        },
        required: [
          'name',
          'servingLabel',
          'calories',
          'protein',
          'carbs',
          'fat',
          'sugar',
          'sodium',
          'fiber',
          'saturatedFat',
          'unsaturatedFat',
        ],
      },
    },
  },
  required: ['summary', 'items'],
};

const RECIPE_IMPORT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING, description: 'Concise recipe title' },
    englishDishName: {
      type: Type.STRING,
      description: 'Concise English culinary dish name for photo search (e.g. "Algerian Eggplant Hmiss")',
    },
    description: {
      type: Type.STRING,
      description: '1 to 2 sentence appetizing description of the dish and key ingredients',
    },
    imageSearchQueries: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '3 to 4 English/French/local culinary photo search queries matching the exact dish and key ingredients',
    },
    category: {
      type: Type.STRING,
      description: 'One of: High Protein, Algerian, Quick Breakfast, Low Carb, Balanced, Snacks',
    },
    prepMinutes: { type: Type.NUMBER },
    servings: { type: Type.NUMBER },
    ingredients: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          amount: { type: Type.STRING },
          calories: { type: Type.NUMBER },
          protein: { type: Type.NUMBER },
          carbs: { type: Type.NUMBER },
          fat: { type: Type.NUMBER },
          sugar: { type: Type.NUMBER },
          sodium: { type: Type.NUMBER },
          fiber: { type: Type.NUMBER },
          saturatedFat: { type: Type.NUMBER },
          unsaturatedFat: { type: Type.NUMBER },
        },
        required: [
          'name',
          'amount',
          'calories',
          'protein',
          'carbs',
          'fat',
          'sugar',
          'sodium',
          'fiber',
          'saturatedFat',
          'unsaturatedFat',
        ],
      },
    },
  },
  required: ['name', 'englishDishName', 'imageSearchQueries', 'category', 'prepMinutes', 'servings', 'ingredients'],
};

const RECIPE_ASSISTANT_INTERACTION_SCHEMA = {
  type: 'object',
  properties: {
    mealName: { type: 'string', description: 'Clear, appetizing name of the dish or meal in the user language' },
    englishDishName: {
      type: 'string',
      description: 'Accurate English culinary name of the exact dish (e.g. "Algerian Ghardaia Hmiss with Grilled Eggplant")',
    },
    description: {
      type: 'string',
      description: 'Brief 1-2 sentence appetizing description of the dish and its preparation in the same language as the user',
    },
    calories: { type: 'number', description: 'Total estimated kcal for the meal' },
    protein: { type: 'number', description: 'Grams of protein' },
    carbs: { type: 'number', description: 'Grams of carbohydrates' },
    fats: { type: 'number', description: 'Grams of fats' },
    summary: {
      type: 'string',
      description: 'Brief friendly reply confirming the dish and nutritional breakdown in the same language as the user',
    },
    prepMinutes: { type: 'number', description: 'Estimated preparation time in minutes' },
    servings: { type: 'number', description: 'Number of servings (usually 1)' },
    category: {
      type: 'string',
      description: 'One of: High Protein, Algerian, Quick Breakfast, Low Carb, Balanced, Snacks',
    },
    ingredients: {
      type: 'array',
      description: 'Key ingredients of the dish with realistic portions and macros summing approximately to the total',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          amount: { type: 'string' },
          calories: { type: 'number' },
          protein: { type: 'number' },
          carbs: { type: 'number' },
          fat: { type: 'number' },
        },
        required: ['name', 'amount', 'calories', 'protein', 'carbs', 'fat'],
      },
    },
    imageSearchQueries: {
      type: 'array',
      description: '3 to 4 clean search queries in English, French, or Arabic (no amounts/numbers) for finding a real dish photograph',
      items: { type: 'string' },
    },
  },
  required: [
    'mealName',
    'englishDishName',
    'description',
    'calories',
    'protein',
    'carbs',
    'fats',
    'summary',
    'category',
    'ingredients',
    'imageSearchQueries',
  ],
};

function cleanFoodName(raw: unknown): string {
  let name = String(raw || 'Detected Food').replace(/\s+/g, ' ').trim();
  // Strip any model self-corrections / reasoning remarks
  name = name.replace(/\s*[-–—,;]?\s*\bwait\b[:,]?\s*.*$/i, '').trim();
  // Strip noisy barcode or overly verbose parenthetical metadata
  name = name
    .replace(/\(\s*(?:barcode|upc|ean|gtin)\s*[:#]?[^)]*\)/gi, '')
    .replace(/\([^)]{32,}\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/[\s,;:\-–—]+$/g, '')
    .trim();
  return name || 'Detected Food';
}

function cleanServingLabel(raw: unknown): string {
  let label = String(raw || '1 serving').replace(/\s+/g, ' ').trim();
  label = label
    .replace(/\s*[-–—,;]?\s*\bwait\b[:,]?\s*.*$/i, '')
    .replace(/\(\s*(?:barcode|upc|ean|gtin)\s*[:#]?[^)]*\)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/[\s,;:\-–—]+$/g, '')
    .trim();
  if (label.length > 28) {
    label = label.slice(0, 28).trim();
  }
  return label || '1 serving';
}

function cleanSummaryText(raw: unknown, fallback: string): string {
  let text = String(raw || '').replace(/\s+/g, ' ').trim();
  text = text
    .replace(/\s*[-–—,;]?\s*\bwait\b[:,]?\s*.*$/i, '')
    .replace(/[\s,;:\-–—]+$/g, '')
    .trim();
  return text || fallback;
}

function sanitizeItems(rawItems: unknown): Array<{
  name: string;
  servingLabel: string;
  nutrients: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    sugar: number;
    sodium: number;
    fiber: number;
    saturatedFat: number;
    unsaturatedFat: number;
  };
}> {
  if (!Array.isArray(rawItems)) return [];
  const round1 = (n: unknown) => {
    const num = Number(n);
    return Number.isFinite(num) && num >= 0 ? Math.round(num * 10) / 10 : 0;
  };
  const round0 = (n: unknown) => {
    const num = Number(n);
    return Number.isFinite(num) && num >= 0 ? Math.round(num) : 0;
  };

  return rawItems
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      name: cleanFoodName(item.name),
      servingLabel: cleanServingLabel(item.servingLabel),
      nutrients: {
        calories: round0(item.calories),
        protein: round1(item.protein),
        carbs: round1(item.carbs),
        fat: round1(item.fat),
        sugar: round1(item.sugar),
        sodium: round0(item.sodium),
        fiber: round1(item.fiber),
        saturatedFat: round1(item.saturatedFat),
        unsaturatedFat: round1(item.unsaturatedFat),
      },
    }));
}

function handleAiError(res: express.Response, err: unknown) {
  let message = err instanceof Error ? err.message : 'AI processing failed.';
  // Unwrap JSON error payloads returned by SDK/API into a clean user-facing message
  if (message.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(message) as { error?: { message?: string; code?: number } };
      if (parsed?.error?.message) {
        message = parsed.error.message;
      }
    } catch {
      // keep original message
    }
  }
  const status = message.includes('GEMINI_API_KEY')
    ? 400
    : message.includes('403') || message.includes('PERMISSION_DENIED')
    ? 403
    : message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
    ? 429
    : message.includes('503') || message.includes('UNAVAILABLE') || message.includes('high demand')
    ? 503
    : 500;
  res.status(status).json({ error: message });
}

// 1. AI Scan It / Package Scan / Barcode Photo
app.post('/api/ai/analyze-image', async (req, res) => {
  try {
    const { imageBase64, mimeType, mode } = req.body as {
      imageBase64?: string;
      mimeType?: string;
      mode?: 'meal' | 'package' | 'barcode';
    };

    if (!imageBase64) {
      res.status(400).json({ error: 'Please upload or capture an image first.' });
      return;
    }

    const cleanMime = normalizeMimeType(mimeType, 'image/jpeg');
    const ai = getAiClient();

    const promptText =
      mode === 'package'
        ? 'Read the nutrition facts panel and product name from this food packaging image. Return ONLY a concise clean product name (no barcode digits or extra notes), a short servingLabel (e.g. "100g" or "1 bar (40g)"), and exact per-serving nutrition facts (calories, protein, carbs, fat, sugar, sodium in mg, fiber, saturatedFat, unsaturatedFat). If unsaturatedFat is not printed, estimate totalFat minus saturatedFat.'
        : mode === 'barcode'
        ? 'Inspect this barcode or packaged product image. Return ONLY the clean concise brand + product name (max 5 words, NO barcode digits, NO mineral/ingredient lists, NO parenthetical notes or commentary), a concise servingLabel (e.g. "500ml" or "100g"), and accurate per-serving nutrition facts.'
        : 'Identify every food and beverage item visible in this meal photo. Return clean concise item names, short servingLabel sizes, and accurate calories, macros, and micronutrients (sugar, sodium in mg, fiber, saturatedFat, unsaturatedFat) for each item.';

    const response = await generateWithFallback(ai, {
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: cleanMime,
              data: imageBase64,
            },
          },
          { text: promptText },
        ],
      },
      config: {
        systemInstruction:
          'You are an expert registered dietitian and nutrition analyzer. Always return valid JSON matching the schema with clean concise food/product names and accurate nutritional values. Never include raw reasoning, self-corrections, "wait...", barcode numbers, or origin/mineral lists inside product names.',
        responseMimeType: 'application/json',
        responseSchema: MEAL_ITEM_SCHEMA,
      },
    });

    const parsed = extractJson<{ summary?: string; items?: unknown }>(response.text, {
      summary: '',
      items: [],
    });

    res.json({
      summary: cleanSummaryText(parsed.summary, 'Meal analyzed'),
      items: sanitizeItems(parsed.items),
    });
  } catch (err) {
    handleAiError(res, err);
  }
});

// 2. Barcode Number Lookup (Open Food Facts + Gemini enrichment fallback)
app.post('/api/ai/barcode-lookup', async (req, res) => {
  try {
    const { barcode } = req.body as { barcode?: string };
    const cleanCode = (barcode || '').replace(/[^0-9A-Za-z]/g, '');
    if (!cleanCode) {
      res.status(400).json({ error: 'Please enter a valid barcode number.' });
      return;
    }

    // Try Open Food Facts first for real UPC/EAN data (5s timeout guard)
    try {
      const offRes = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(cleanCode)}.json`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (offRes.ok) {
        const offJson = (await offRes.json()) as {
          status?: number;
          product?: {
            product_name?: string;
            brands?: string;
            serving_size?: string;
            nutriments?: Record<string, number | string>;
          };
        };
        if (offJson.status === 1 && offJson.product) {
          const p = offJson.product;
          const n = p.nutriments || {};
          const num = (v: unknown) => {
            const parsed = Number(v);
            return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
          };
          const kcal = Math.round(
            num(n['energy-kcal_serving']) ??
              num(n['energy-kcal_100g']) ??
              num(n['energy-kcal']) ??
              0
          );
          const protein =
            Math.round((num(n.proteins_serving) ?? num(n.proteins_100g) ?? 0) * 10) / 10;
          const carbs =
            Math.round((num(n.carbohydrates_serving) ?? num(n.carbohydrates_100g) ?? 0) * 10) / 10;
          const fat = Math.round((num(n.fat_serving) ?? num(n.fat_100g) ?? 0) * 10) / 10;
          const sugar = Math.round((num(n.sugars_serving) ?? num(n.sugars_100g) ?? 0) * 10) / 10;
          const sodium = Math.round((num(n.sodium_serving) ?? num(n.sodium_100g) ?? 0) * 1000);
          const fiber = Math.round((num(n.fiber_serving) ?? num(n.fiber_100g) ?? 0) * 10) / 10;
          const sat =
            Math.round(
              (num(n['saturated-fat_serving']) ?? num(n['saturated-fat_100g']) ?? 0) * 10
            ) / 10;
          const unsat = Math.max(0, Math.round((fat - sat) * 10) / 10);

          if (kcal > 0 || protein > 0 || carbs > 0 || fat > 0) {
            const label = cleanServingLabel(p.serving_size || '100g');
            const title = cleanFoodName(
              [p.brands, p.product_name].filter(Boolean).join(' ') || `Product ${cleanCode}`
            );
            res.json({
              summary: `Matched ${title}`,
              items: [
                {
                  name: title,
                  servingLabel: label,
                  nutrients: {
                    calories: kcal,
                    protein,
                    carbs,
                    fat,
                    sugar,
                    sodium,
                    fiber,
                    saturatedFat: sat,
                    unsaturatedFat: unsat,
                  },
                },
              ],
            });
            return;
          }
        }
      }
    } catch {
      // Fall through to Gemini lookup
    }

    const ai = getAiClient();
    const response = await generateWithFallback(ai, {
      contents: `Look up or identify the packaged food product for UPC/EAN barcode "${cleanCode}". Return ONLY its clean concise brand + product name (max 5 words, NO barcode digits, NO parenthetical notes or commentary), a short servingLabel (e.g. "100g" or "500ml"), and accurate per-serving nutrition facts.`,
      config: {
        systemInstruction:
          'You are a nutrition database assistant. If the barcode is a known consumer food product, return clean concise JSON without raw reasoning, self-corrections, barcode numbers, or origin/ingredient dumps in the name. If unknown, return an empty items array.',
        responseMimeType: 'application/json',
        responseSchema: MEAL_ITEM_SCHEMA,
      },
    });

    const parsed = extractJson<{ summary?: string; items?: unknown }>(response.text, {
      summary: '',
      items: [],
    });

    res.json({
      summary: cleanSummaryText(parsed.summary, `Barcode ${cleanCode}`),
      items: sanitizeItems(parsed.items),
    });
  } catch (err) {
    handleAiError(res, err);
  }
});

// 3. Say It (Audio transcription via gemini-3.5-transcribe with multimodal gemini-4-hydrogen fallback + meal parsing)
app.post('/api/ai/say-it', async (req, res) => {
  try {
    const { transcript, audioBase64, mimeType } = req.body as {
      transcript?: string;
      audioBase64?: string;
      mimeType?: string;
    };

    const ai = getAiClient();
    let finalTranscript = (transcript || '').trim();
    const cleanAudioMime = normalizeMimeType(mimeType, 'audio/webm');

    if (!finalTranscript && audioBase64) {
      let transcribedOk = false;
      try {
        const transcribeRes = await withRetry(() =>
          ai.models.generateContent({
            model: 'gemini-3.5-transcribe',
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType: cleanAudioMime,
                    data: audioBase64,
                  },
                },
                { text: 'Transcribe the spoken meal description verbatim.' },
              ],
            },
          })
        );
        finalTranscript = (transcribeRes.text ?? '').trim();
        transcribedOk = Boolean(finalTranscript);
      } catch {
        transcribedOk = false;
      }

      // Fallback to multimodal audio understanding if gemini-3.5-transcribe is busy/unavailable
      if (!transcribedOk) {
        const directRes = await generateWithFallback(ai, {
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: cleanAudioMime,
                  data: audioBase64,
                },
              },
              {
                text: 'Listen to this spoken meal description. Put the verbatim transcription in "summary" and parse every spoken food item with accurate calories, protein, carbs, fat, sugar, sodium (mg), fiber, saturatedFat, and unsaturatedFat in "items". If no speech is audible, return an empty items array.',
              },
            ],
          },
          config: {
            systemInstruction:
              'You are a nutritionist parsing spoken meal audio into structured nutrition entries. Split multi-food descriptions into clean individual items.',
            responseMimeType: 'application/json',
            responseSchema: MEAL_ITEM_SCHEMA,
          },
        });

        const parsedAudio = extractJson<{ summary?: string; items?: unknown }>(directRes.text, {
          summary: '',
          items: [],
        });
        const cleanedItems = sanitizeItems(parsedAudio.items);
        if (cleanedItems.length === 0) {
          res.status(400).json({ error: 'Could not hear any food items. Try speaking clearly or type your meal.' });
          return;
        }
        res.json({
          transcript: parsedAudio.summary || '',
          summary: parsedAudio.summary || 'Meal parsed from voice description',
          items: cleanedItems,
        });
        return;
      }
    }

    if (!finalTranscript) {
      res.status(400).json({ error: 'Please speak or type what you ate.' });
      return;
    }

    const parseRes = await generateWithFallback(ai, {
      contents: `Parse this natural-language meal description into individual food items with accurate calories, protein, carbs, fat, sugar, sodium (mg), fiber, saturatedFat, and unsaturatedFat: "${finalTranscript}"`,
      config: {
        systemInstruction:
          'You are a nutritionist parsing spoken or typed meal descriptions into structured nutrition entries. Split multi-food descriptions into clean individual items.',
        responseMimeType: 'application/json',
        responseSchema: MEAL_ITEM_SCHEMA,
      },
    });

    const parsed = extractJson<{ summary?: string; items?: unknown }>(parseRes.text, {
      summary: '',
      items: [],
    });

    res.json({
      transcript: finalTranscript,
      summary: parsed.summary || 'Meal parsed from voice description',
      items: sanitizeItems(parsed.items),
    });
  } catch (err) {
    handleAiError(res, err);
  }
});

// 4. Import Recipe from URL or pasted text/caption (TikTok, Google, blogs, etc.)
app.post('/api/ai/import-recipe', async (req, res) => {
  try {
    const { source } = req.body as { source?: string };
    const trimmed = (source || '').trim();
    if (!trimmed) {
      res.status(400).json({ error: 'Please paste a recipe link, caption, or ingredients list.' });
      return;
    }

    let pageSnippet = '';
    if (/^https?:\/\//i.test(trimmed)) {
      try {
        const u = new URL(trimmed);
        const host = u.hostname.toLowerCase();
        // Skip local/private hostnames
        if (
          host !== 'localhost' &&
          !host.startsWith('127.') &&
          !host.startsWith('10.') &&
          !host.startsWith('192.168.')
        ) {
          const pageRes = await fetch(u.toString(), {
            signal: AbortSignal.timeout(4500),
            headers: {
              'User-Agent': 'Mozilla/5.0 (compatible; DailyTrackerBot/1.0)',
            },
          });
          if (pageRes.ok) {
            const html = await pageRes.text();
            const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] || '';
            const descMatch =
              html.match(/<meta[^>]+(?:name=["']description["']|property=["']og:description["'])[^>]+content=["']([^"']+)["']/i)?.[1] ||
              '';
            pageSnippet = `${titleMatch}\n${descMatch}\n${html
              .replace(/<script[\s\S]*?<\/script>/gi, ' ')
              .replace(/<style[\s\S]*?<\/style>/gi, ' ')
              .replace(/<[^>]+>/g, ' ')
              .replace(/\s+/g, ' ')
              .slice(0, 3500)}`;
          }
        }
      } catch {
        // Proceed with the URL/caption string itself
      }
    }

    const ai = getAiClient();
    const response = await generateWithFallback(ai, {
      contents: `Extract or reconstruct a structured healthy recipe with ingredient nutrition facts from the following input:\n\nINPUT: ${trimmed}${
        pageSnippet ? `\n\nFETCHED_PAGE_CONTEXT:\n${pageSnippet}` : ''
      }`,
      config: {
        systemInstruction:
          'You are a culinary nutritionist. Convert a recipe link, TikTok/social caption, or recipe text into a structured recipe JSON with englishDishName, concise description, imageSearchQueries (3-4 accurate, real-world food photo search queries—e.g. standard English culinary name + "recipe", standard French culinary name for Maghrebi/Mediterranean dishes like "tajine petits pois artichauts", and native dish title), realistic prepMinutes, servings (>=1), category ("High Protein", "Algerian", "Quick Breakfast", "Low Carb", "Balanced", or "Snacks"), and accurate per-ingredient calories & macros.',
        responseMimeType: 'application/json',
        responseSchema: RECIPE_IMPORT_SCHEMA,
      },
    });

    const parsed = extractJson<{
      name?: string;
      englishDishName?: string;
      description?: string;
      imageSearchQueries?: unknown;
      category?: string;
      prepMinutes?: number;
      servings?: number;
      ingredients?: unknown;
    }>(response.text, {});

    const allowedCats = ['High Protein', 'Algerian', 'Quick Breakfast', 'Low Carb', 'Balanced', 'Snacks'];
    const safeCategory = allowedCats.includes(parsed.category || '')
      ? parsed.category!
      : 'Balanced';

    const rawIngredients = Array.isArray(parsed.ingredients) ? parsed.ingredients : [];
    const round1 = (n: unknown) => {
      const v = Number(n);
      return Number.isFinite(v) && v >= 0 ? Math.round(v * 10) / 10 : 0;
    };
    const round0 = (n: unknown) => {
      const v = Number(n);
      return Number.isFinite(v) && v >= 0 ? Math.round(v) : 0;
    };

    const ingredients = rawIngredients
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((ing, idx) => ({
        id: `imp-${Date.now()}-${idx}`,
        name: String(ing.name || 'Ingredient').trim(),
        amount: String(ing.amount || '1 serving').trim(),
        nutrients: {
          calories: round0(ing.calories),
          protein: round1(ing.protein),
          carbs: round1(ing.carbs),
          fat: round1(ing.fat),
          sugar: round1(ing.sugar),
          sodium: round0(ing.sodium),
          fiber: round1(ing.fiber),
          saturatedFat: round1(ing.saturatedFat),
          unsaturatedFat: round1(ing.unsaturatedFat),
        },
      }));

    if (!parsed.name || ingredients.length === 0) {
      res.status(400).json({
        error: 'Could not extract recipe ingredients from that link or text. Try pasting the recipe description or ingredients.',
      });
      return;
    }

    const imageSearchQueries = Array.isArray(parsed.imageSearchQueries)
      ? parsed.imageSearchQueries.map((q) => String(q || '').trim()).filter(Boolean).slice(0, 5)
      : [];

    res.json({
      name: String(parsed.name).trim(),
      englishDishName: parsed.englishDishName ? String(parsed.englishDishName).trim() : undefined,
      description: parsed.description ? String(parsed.description).trim() : undefined,
      imageSearchQueries,
      category: safeCategory,
      prepMinutes: Math.max(1, round0(parsed.prepMinutes) || 15),
      servings: Math.max(1, round0(parsed.servings) || 2),
      ingredients,
    });
  } catch (err) {
    handleAiError(res, err);
  }
});

// Helper: Run Interactions API JSON call with automatic model fallback
async function createJsonInteraction<T>(
  ai: GoogleGenAI,
  opts: {
    input: Parameters<GoogleGenAI['interactions']['create']>[0]['input'];
    systemInstruction: string;
    schema: Record<string, unknown>;
    primaryModel?: string;
    fallbackModel?: string;
    thinkingLevel?: 'minimal' | 'low' | 'medium';
    timeoutMs?: number;
  },
  fallback: T,
): Promise<T> {
  const primary = opts.primaryModel || 'gemini-4-hydrogen';
  const secondary = opts.fallbackModel || 'gemini-3.5-flash-lite';
  const timeoutMs = opts.timeoutMs ?? 25000;

  const withTimeout = async <R>(promise: Promise<R>, label: string): Promise<R> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs);
    });
    try {
      return await Promise.race([promise, timeoutPromise]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  const runModel = async (model: string, level?: 'minimal' | 'low' | 'medium'): Promise<T> => {
    const res = await withTimeout(
      ai.interactions.create({
        model,
        input: opts.input,
        system_instruction: opts.systemInstruction,
        ...(level && model.startsWith('gemini-4') ? { generation_config: { thinking_level: level } } : {}),
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: opts.schema,
        },
      }),
      `interactions.create(${model})`,
    );
    return extractJson<T>(res.output_text, fallback);
  };

  try {
    return await runModel(primary, opts.thinkingLevel ?? 'low');
  } catch (primaryErr) {
    const isTimeoutErr = primaryErr instanceof Error && primaryErr.message.includes('timed out');
    if ((!shouldFallbackModel(primaryErr) && !isTimeoutErr) || primary === secondary) {
      throw primaryErr;
    }
    return await runModel(secondary);
  }
}

// 5. Interactive AI Meal & Recipe Assistant Chat (Free-tier Interactions API)
app.post('/api/ai/recipe-assistant', async (req, res) => {
  try {
    const { message, history } = req.body as {
      message?: string;
      history?: Array<{ role: 'user' | 'assistant'; text: string }>;
    };

    const trimmed = (message || '').trim();
    if (!trimmed) {
      res.status(400).json({ error: 'Please describe a meal, ingredients, or recipe.' });
      return;
    }

    const ai = getAiClient();
    const recentHistory = Array.isArray(history)
      ? history
          .slice(-6)
          .map((h) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${String(h.text || '').slice(0, 300)}`)
          .join('\n')
      : '';

    const promptText = `${
      recentHistory ? `Recent conversation:\n${recentHistory}\n\n` : ''
    }User meal/recipe request:\n${trimmed}`;

    const parsed = await createJsonInteraction<{
      mealName?: string;
      englishDishName?: string;
      description?: string;
      calories?: number;
      protein?: number;
      carbs?: number;
      fats?: number;
      summary?: string;
      prepMinutes?: number;
      servings?: number;
      category?: string;
      ingredients?: unknown;
      imageSearchQueries?: unknown;
    }>(
      ai,
      {
        input: promptText,
        systemInstruction:
          'You are a bilingual (English & Arabic) chef and registered nutritionist. Generate or analyze the requested dish/recipe accurately, including realistic total macros, a concise culinary description, structured key ingredients with per-ingredient macros, englishDishName, and 3-4 concise, real-world visual imageSearchQueries (never invent broken French/transliterated words: use standard English dish name + "recipe", standard French dish name if North African/Mediterranean e.g. "tajine petits pois artichauts", and native Arabic/regional dish title) for matching a real dish photo. Respond in the SAME language the user wrote in for mealName, description, summary, and ingredient names. Use category "Algerian" for Algerian/Maghrebi dishes when appropriate.',
        schema: RECIPE_ASSISTANT_INTERACTION_SCHEMA,
        primaryModel: 'gemini-4-hydrogen',
        fallbackModel: 'gemini-3.5-flash-lite',
        thinkingLevel: 'low',
      },
      {}
    );

    const round1 = (n: unknown) => {
      const v = Number(n);
      return Number.isFinite(v) && v >= 0 ? Math.round(v * 10) / 10 : 0;
    };
    const round0 = (n: unknown) => {
      const v = Number(n);
      return Number.isFinite(v) && v >= 0 ? Math.round(v) : 0;
    };

    const allowedCats = ['High Protein', 'Algerian', 'Quick Breakfast', 'Low Carb', 'Balanced', 'Snacks'];
    const safeCategory = allowedCats.includes(parsed.category || '')
      ? parsed.category!
      : 'Balanced';

    if (!parsed.mealName && !parsed.summary) {
      res.status(502).json({
        error: 'Gemini returned an incomplete response. Please try describing your ingredients again.',
      });
      return;
    }

    const rawIngredients = Array.isArray(parsed.ingredients) ? parsed.ingredients : [];
    const ingredients = rawIngredients
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .slice(0, 12)
      .map((ing, idx) => ({
        id: `ai-ing-${Date.now()}-${idx}`,
        name: String(ing.name || 'Ingredient').trim(),
        amount: String(ing.amount || '1 serving').trim(),
        nutrients: {
          calories: round0(ing.calories),
          protein: round1(ing.protein),
          carbs: round1(ing.carbs),
          fat: round1(ing.fat),
          sugar: 0,
          sodium: 0,
          fiber: 0,
          saturatedFat: 0,
          unsaturatedFat: 0,
        },
      }));

    const imageSearchQueries = Array.isArray(parsed.imageSearchQueries)
      ? parsed.imageSearchQueries.map((q) => String(q || '').trim()).filter(Boolean).slice(0, 5)
      : [];

    res.json({
      mealName: String(parsed.mealName || 'Custom AI Meal').trim(),
      englishDishName: parsed.englishDishName ? String(parsed.englishDishName).trim() : undefined,
      description: parsed.description ? String(parsed.description).trim() : undefined,
      calories: round0(parsed.calories),
      protein: round1(parsed.protein),
      carbs: round1(parsed.carbs),
      fats: round1(parsed.fats),
      summary: String(parsed.summary || 'Here is your nutritional breakdown.').trim(),
      prepMinutes: Math.max(1, round0(parsed.prepMinutes) || 15),
      servings: Math.max(1, round0(parsed.servings) || 1),
      category: safeCategory,
      ingredients,
      imageSearchQueries,
    });
  } catch (err) {
    handleAiError(res, err);
  }
});

// 6. Real Dish Reference Lookup + Gemini Vision Verification for AI Chef & Recipe Import
interface CandidatePhoto {
  url: string;
  fallbackUrl?: string;
  title: string;
  source: string;
}

const BAD_PHOTO_TITLE_RE =
  /logo|flag|map|diagram|chart|coat of arms|emblem|icon|symbol|portrait|person|chef|market stall|supermarket|grocery|bottle|jar|packaging|label|menu|receipt|screenshot|wiki|stub|\.(?:svg|gif|pdf|tif|tiff|djvu)$/i;

const BAD_IMAGE_HOST_RE =
  /(?:vecteezy\.com|shutterstock\.com|istockphoto\.com|alamy\.com|123rf\.com|depositphotos\.com|dreamstime\.com|gettyimages\.com|stock\.adobe\.com|freepik\.com|canstockphoto\.|pond5\.com|dissolve\.com|agefotostock\.com)/i;

function isAcceptableFoodCandidateUrl(url: string, title: string, width?: number, height?: number): boolean {
  if (!url || !/^https?:\/\//i.test(url)) return false;
  if (BAD_IMAGE_HOST_RE.test(url)) return false;
  if (BAD_PHOTO_TITLE_RE.test(url) || BAD_PHOTO_TITLE_RE.test(title)) return false;
  if (width && height) {
    if (Math.min(width, height) < 260) return false;
    const ratio = width / height;
    if (ratio < 0.6 || ratio > 2.4) return false;
  }
  return true;
}

function candidateQualityScore(c: CandidatePhoto): number {
  const u = c.url.toLowerCase();
  if (c.source === 'themealdb' || u.includes('cpcdn.com') || u.includes('journaldesfemmes') || u.includes('marmiton')) {
    return 100;
  }
  if (u.includes('i.ytimg.com') || u.includes('youtube.com')) return 20;
  if (u.includes('pinimg.com')) return 45;
  if (c.source.endsWith('wikipedia') || c.source === 'commons.wikimedia') return 75;
  return 85;
}

async function searchBingDishPhotos(queryText: string): Promise<CandidatePhoto[]> {
  try {
    const endpoint = `https://www.bing.com/images/search?q=${encodeURIComponent(queryText)}&form=HDRSC2&first=1`;
    const r = await fetch(endpoint, {
      signal: AbortSignal.timeout(4500),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9,fr;q=0.8,ar;q=0.7',
      },
    });
    if (!r.ok) return [];
    const html = await r.text();
    const out: CandidatePhoto[] = [];
    for (const m of html.matchAll(/class="iusc"[^>]*?m="([^"]+)"/g)) {
      if (out.length >= 10) break;
      try {
        const jsonStr = m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&');
        const obj = JSON.parse(jsonStr) as { murl?: string; turl?: string; t?: string };
        const src = obj.murl || obj.turl || '';
        const title = String(obj.t || queryText);
        if (isAcceptableFoodCandidateUrl(src, title)) {
          out.push({
            url: src,
            fallbackUrl: obj.turl && /^https?:\/\//i.test(obj.turl) ? obj.turl : undefined,
            title,
            source: 'web-recipe',
          });
        }
      } catch {
        // Ignore malformed metadata entry
      }
    }
    return out;
  } catch {
    return [];
  }
}

async function searchWikipediaDishPhotos(queryText: string, langCode: 'en' | 'fr' | 'ar'): Promise<CandidatePhoto[]> {
  try {
    const endpoint = `https://${langCode}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      queryText
    )}&gsrlimit=4&prop=pageimages&piprop=thumbnail|original&pithumbsize=800&format=json`;
    const r = await fetch(endpoint, {
      signal: AbortSignal.timeout(4000),
      headers: {
        'User-Agent': 'ChowHabitApp/1.0 (https://chowhabit.local; contact@chowhabit.local)',
        'Api-User-Agent': 'ChowHabitApp/1.0 (https://chowhabit.local; contact@chowhabit.local)',
      },
    });
    if (!r.ok) return [];
    const data = (await r.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            title?: string;
            thumbnail?: { source?: string; width?: number; height?: number };
          }
        >;
      };
    };
    const pages = Object.values(data.query?.pages ?? {});
    return pages
      .filter((p) => {
        const src = p.thumbnail?.source ?? '';
        return isAcceptableFoodCandidateUrl(
          src,
          p.title ?? '',
          p.thumbnail?.width,
          p.thumbnail?.height
        );
      })
      .map((p) => ({
        url: p.thumbnail!.source!,
        title: String(p.title || queryText),
        source: `${langCode}.wikipedia`,
      }));
  } catch {
    return [];
  }
}

async function searchWikimediaCommonsPhotos(queryText: string): Promise<CandidatePhoto[]> {
  try {
    const endpoint = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
      queryText
    )}&gsrlimit=6&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=800&format=json`;
    const r = await fetch(endpoint, {
      signal: AbortSignal.timeout(4500),
      headers: {
        'User-Agent': 'ChowHabitApp/1.0 (https://chowhabit.local; contact@chowhabit.local)',
        'Api-User-Agent': 'ChowHabitApp/1.0 (https://chowhabit.local; contact@chowhabit.local)',
      },
    });
    if (!r.ok) return [];
    const data = (await r.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            title?: string;
            imageinfo?: Array<{
              thumburl?: string;
              url?: string;
              mime?: string;
              thumbwidth?: number;
              thumbheight?: number;
              width?: number;
              height?: number;
            }>;
          }
        >;
      };
    };
    const pages = Object.values(data.query?.pages ?? {});
    const out: CandidatePhoto[] = [];
    for (const p of pages) {
      const info = p.imageinfo?.[0];
      if (!info) continue;
      if (info.mime && !/^image\/(jpeg|jpg|png|webp)$/i.test(info.mime)) continue;
      const src = info.thumburl || info.url || '';
      const w = info.thumbwidth ?? info.width;
      const h = info.thumbheight ?? info.height;
      if (isAcceptableFoodCandidateUrl(src, p.title ?? '', w, h)) {
        out.push({
          url: src,
          title: String(p.title || queryText).replace(/^File:/i, ''),
          source: 'commons.wikimedia',
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

async function searchTheMealDbPhotos(queryText: string): Promise<CandidatePhoto[]> {
  try {
    const endpoint = `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(queryText)}`;
    const r = await fetch(endpoint, {
      signal: AbortSignal.timeout(3500),
      headers: { 'User-Agent': 'ChowHabitApp/1.0' },
    });
    if (!r.ok) return [];
    const data = (await r.json()) as {
      meals?: Array<{ strMeal?: string; strMealThumb?: string }> | null;
    };
    return (data.meals ?? [])
      .slice(0, 3)
      .filter((m) => m.strMealThumb && isAcceptableFoodCandidateUrl(m.strMealThumb, m.strMeal ?? ''))
      .map((m) => ({
        url: m.strMealThumb!,
        title: String(m.strMeal || queryText),
        source: 'themealdb',
      }));
  } catch {
    return [];
  }
}

async function fetchBufferFromSingleUrl(
  url: string
): Promise<{ base64: string; mimeType: string } | null> {
  try {
    const r = await fetch(url, {
      signal: AbortSignal.timeout(4500),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'image/jpeg,image/png,image/webp,image/*',
      },
    });
    if (!r.ok) return null;
    const contentType = normalizeMimeType(r.headers.get('content-type') || undefined, 'image/jpeg');
    if (!/^image\/(jpeg|jpg|png|webp)$/.test(contentType)) return null;
    const arr = await r.arrayBuffer();
    if (arr.byteLength < 6_000 || arr.byteLength > 5_000_000) return null;
    const mimeType = contentType === 'image/jpg' ? 'image/jpeg' : contentType;
    return {
      base64: Buffer.from(arr).toString('base64'),
      mimeType,
    };
  } catch {
    return null;
  }
}

async function fetchCandidateImageBuffer(
  candidate: CandidatePhoto
): Promise<{ candidate: CandidatePhoto; base64: string; mimeType: string } | null> {
  const primary = await fetchBufferFromSingleUrl(candidate.url);
  if (primary) {
    return { candidate, ...primary };
  }
  if (candidate.fallbackUrl && candidate.fallbackUrl !== candidate.url) {
    const fallback = await fetchBufferFromSingleUrl(candidate.fallbackUrl);
    if (fallback) {
      return { candidate, ...fallback };
    }
  }
  return null;
}

async function collectDishImageCandidates(
  queries: string[],
  mealName: string,
  englishDishName?: string
): Promise<CandidatePhoto[]> {
  const englishWithRecipe =
    englishDishName && !/\brecipe\b/i.test(englishDishName)
      ? `${englishDishName} recipe`
      : englishDishName || '';

  const uniqueQueries = Array.from(
    new Set(
      [
        ...queries,
        englishWithRecipe,
        englishDishName || '',
        mealName,
      ]
        .map((q) => q.replace(/[()[\]]/g, ' ').replace(/\s+/g, ' ').trim())
        .filter((q) => q.length >= 2)
    )
  ).slice(0, 5);

  const primaryQuery = uniqueQueries[0] || mealName;
  const secondaryQuery = uniqueQueries[1] || englishWithRecipe || primaryQuery;
  const tertiaryQuery = uniqueQueries.find((q) => q !== primaryQuery && q !== secondaryQuery) || '';

  const jobs: Array<Promise<CandidatePhoto[]>> = [
    searchBingDishPhotos(primaryQuery),
    searchWikipediaDishPhotos(englishDishName || primaryQuery, 'en'),
    searchWikipediaDishPhotos(primaryQuery, 'fr'),
    searchTheMealDbPhotos(englishDishName || primaryQuery),
  ];

  if (secondaryQuery !== primaryQuery) {
    jobs.push(searchBingDishPhotos(secondaryQuery));
  }
  if (tertiaryQuery) {
    jobs.push(searchBingDishPhotos(tertiaryQuery));
  }
  if (englishWithRecipe && englishWithRecipe !== primaryQuery && englishWithRecipe !== secondaryQuery && englishWithRecipe !== tertiaryQuery) {
    jobs.push(searchBingDishPhotos(englishWithRecipe));
  }

  const settled = await Promise.allSettled(jobs);
  const seen = new Set<string>();
  const deduped: CandidatePhoto[] = [];

  for (const res of settled) {
    if (res.status !== 'fulfilled') continue;
    for (const item of res.value) {
      if (!seen.has(item.url)) {
        seen.add(item.url);
        deduped.push(item);
      }
    }
  }

  // If clean web recipe & Wikipedia searches yielded very few candidates, query Wikimedia once politely
  if (deduped.length < 3) {
    const extraCommons = await searchWikimediaCommonsPhotos(englishDishName || primaryQuery);
    for (const item of extraCommons) {
      if (!seen.has(item.url)) {
        seen.add(item.url);
        deduped.push(item);
      }
    }
  }

  return deduped.sort((a, b) => candidateQualityScore(b) - candidateQualityScore(a));
}

const IMAGE_VERIFICATION_SCHEMA = {
  type: 'object',
  properties: {
    bestIndex: {
      type: 'integer',
      description: '0-based index of the candidate photo that best matches the exact dish and ingredients, or -1 if none accurately depict the dish',
    },
    matchesDish: {
      type: 'boolean',
      description: 'True only if the chosen photo shows a real, appetizing plated food dish matching the recipe title and key ingredients',
    },
    reason: {
      type: 'string',
      description: 'Short explanation of what the selected photo depicts and why it matches or why all candidates were rejected',
    },
  },
  required: ['bestIndex', 'matchesDish', 'reason'],
};

async function verifyDishCandidatesWithGemini(
  ai: GoogleGenAI,
  downloaded: Array<{ candidate: CandidatePhoto; base64: string; mimeType: string }>,
  dishContext: {
    mealName: string;
    englishDishName?: string;
    description?: string;
    ingredients: string[];
  }
) {
  const inputBlocks: Array<
    | { type: 'text'; text: string }
    | { type: 'image'; mime_type: string; data: string }
  > = [
    {
      type: 'text',
      text: `Target dish:\nTitle: ${dishContext.mealName}\n${
        dishContext.englishDishName ? `English culinary name: ${dishContext.englishDishName}\n` : ''
      }${dishContext.description ? `Description: ${dishContext.description}\n` : ''}${
        dishContext.ingredients.length > 0
          ? `Key ingredients: ${dishContext.ingredients.join(', ')}\n`
          : ''
      }\nEvaluate the ${downloaded.length} candidate photographs below (numbered 0 to ${
        downloaded.length - 1
      }). Pick the single cleanest, highest-quality, realistic plated or potted food photograph that genuinely depicts this exact dish and its core ingredients.\nSTRICT REJECTION RULES:\n- Reject any image showing an unrelated dish or contradictory key protein/vegetable (for example, never pick steak, rice, broccoli, pasta, or avocado for roasted eggplant Hmiss, and never pick plain chicken olive tagine if the dish requires green peas & artichokes).\n- Reject images covered in large text banners, YouTube video titles/watermarks, stock-agency watermarks, packaging labels, collages, or blurry/unplated raw groceries.\n- If NO candidate accurately matches the dish cleanly, return bestIndex: -1 and matchesDish: false.`,
    },
  ];

  downloaded.forEach((item, idx) => {
    inputBlocks.push({
      type: 'text',
      text: `Candidate ${idx} (title: "${item.candidate.title}"):`,
    });
    inputBlocks.push({
      type: 'image',
      mime_type: item.mimeType,
      data: item.base64,
    });
  });

  return createJsonInteraction<{
    bestIndex?: number;
    matchesDish?: boolean;
    reason?: string;
  }>(
    ai,
    {
      input: inputBlocks,
      systemInstruction:
        'You are a strict culinary photo editor. Verify whether real dish photographs cleanly match the exact recipe name and core ingredients without watermarks or heavy text banners. Never approve an unrelated dish.',
      schema: IMAGE_VERIFICATION_SCHEMA,
      primaryModel: 'gemini-3.5-flash-lite',
      fallbackModel: 'gemini-4-hydrogen',
      thinkingLevel: 'low',
    },
    { bestIndex: -1, matchesDish: false, reason: 'Verification failed' }
  );
}

app.post('/api/ai/recipe-image', async (req, res) => {
  try {
    const { mealName, englishDishName, description, ingredients, imageSearchQueries } = req.body as {
      mealName?: string;
      englishDishName?: string;
      description?: string;
      ingredients?: string[];
      imageSearchQueries?: string[];
    };

    const cleanTitle = String(mealName || '').trim();
    if (!cleanTitle) {
      res.status(400).json({ error: 'Dish name is required.' });
      return;
    }

    const ai = getAiClient();
    const ingList = Array.isArray(ingredients)
      ? ingredients.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 10)
      : [];

    let resolvedEnglish = englishDishName ? String(englishDishName).trim() : undefined;
    let queries = Array.isArray(imageSearchQueries)
      ? imageSearchQueries.map((x) => String(x || '').trim()).filter(Boolean)
      : [];

    // If caller didn't pass visual queries (e.g. direct dish search), translate & expand via Gemini
    if (queries.length === 0) {
      const qData = await createJsonInteraction<{
        englishDishName?: string;
        queries?: string[];
      }>(
        ai,
        {
          input: `Dish: "${cleanTitle}"${ingList.length > 0 ? `\nIngredients: ${ingList.join(', ')}` : ''}`,
          systemInstruction:
            'Generate an accurate English culinary name and 3 concise visual photo search queries (standard English dish name + "recipe", standard French culinary name if Maghrebi/Mediterranean, and regional/native culinary name) to find a real plated photograph of this exact dish.',
          schema: {
            type: 'object',
            properties: {
              englishDishName: { type: 'string' },
              queries: { type: 'array', items: { type: 'string' } },
            },
            required: ['englishDishName', 'queries'],
          },
          primaryModel: 'gemini-3.5-flash-lite',
          fallbackModel: 'gemini-4-hydrogen',
          thinkingLevel: 'low',
        },
        {}
      );
      if (Array.isArray(qData.queries)) {
        queries = qData.queries.map((x) => String(x || '').trim()).filter(Boolean);
      }
      if (!resolvedEnglish && qData.englishDishName) {
        resolvedEnglish = String(qData.englishDishName).trim();
        queries.unshift(`${resolvedEnglish} recipe`);
      }
    }

    const candidates = await collectDishImageCandidates(queries, cleanTitle, resolvedEnglish);
    const firstBatch = (
      await Promise.all(candidates.slice(0, 5).map(fetchCandidateImageBuffer))
    ).filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (firstBatch.length > 0) {
      const verdict = await verifyDishCandidatesWithGemini(ai, firstBatch, {
        mealName: cleanTitle,
        englishDishName: resolvedEnglish,
        description,
        ingredients: ingList,
      });

      const idx = typeof verdict.bestIndex === 'number' ? verdict.bestIndex : -1;
      if (verdict.matchesDish && idx >= 0 && idx < firstBatch.length) {
        const chosen = firstBatch[idx];
        res.json({
          matched: true,
          imageUrl: `data:${chosen.mimeType};base64,${chosen.base64}`,
          sourceTitle: chosen.candidate.title,
          source: chosen.candidate.source,
        });
        return;
      }
    }

    // Round 2: Combine remaining candidates with a fresh descriptive English/French food query
    const backupCandidates: CandidatePhoto[] = candidates.slice(5, 10);
    if (backupCandidates.length < 4) {
      const englishIngs = await createJsonInteraction<{ fallbackQuery?: string }>(
        ai,
        {
          input: `Dish: "${cleanTitle}"${resolvedEnglish ? ` (${resolvedEnglish})` : ''}\nIngredients: ${ingList.join(', ')}`,
          systemInstruction:
            'Provide one concise 3-to-5 word recipe photo search query in English (or standard French if North African cuisine) naming the dish and its 2 signature cooked ingredients + "recipe".',
          schema: {
            type: 'object',
            properties: { fallbackQuery: { type: 'string' } },
            required: ['fallbackQuery'],
          },
          primaryModel: 'gemini-3.5-flash-lite',
          fallbackModel: 'gemini-4-hydrogen',
          thinkingLevel: 'low',
        },
        {}
      );
      const q2 = (englishIngs.fallbackQuery || `${resolvedEnglish || cleanTitle} ${ingList.slice(0, 2).join(' ')}`).trim();
      if (q2) {
        const [bingExtra, cmExtra] = await Promise.all([
          searchBingDishPhotos(q2),
          searchWikimediaCommonsPhotos(q2),
        ]);
        const seenUrls = new Set(candidates.map((c) => c.url));
        for (const item of [...bingExtra, ...cmExtra].sort((a, b) => candidateQualityScore(b) - candidateQualityScore(a))) {
          if (!seenUrls.has(item.url)) {
            seenUrls.add(item.url);
            backupCandidates.push(item);
          }
        }
      }
    }

    if (backupCandidates.length > 0) {
      const secondBatch = (
        await Promise.all(backupCandidates.slice(0, 5).map(fetchCandidateImageBuffer))
      ).filter((x): x is NonNullable<typeof x> => Boolean(x));

      if (secondBatch.length > 0) {
        const verdict2 = await verifyDishCandidatesWithGemini(ai, secondBatch, {
          mealName: cleanTitle,
          englishDishName: resolvedEnglish,
          description,
          ingredients: ingList,
        });
        const idx2 = typeof verdict2.bestIndex === 'number' ? verdict2.bestIndex : -1;
        if (verdict2.matchesDish && idx2 >= 0 && idx2 < secondBatch.length) {
          const chosen = secondBatch[idx2];
          res.json({
            matched: true,
            imageUrl: `data:${chosen.mimeType};base64,${chosen.base64}`,
            sourceTitle: chosen.candidate.title,
            source: chosen.candidate.source,
          });
          return;
        }
      }
    }

    res.json({
      matched: false,
      imageUrl: null,
    });
  } catch (err) {
    handleAiError(res, err);
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ChowHabit server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
