// /lib/design/engines.ts
// AI image generation for the design tools.
//
// OpenAI shut down gpt-image-1 on 23 October 2026 (and DALL-E 3 in May 2026),
// and the old "premium" path called Imagen 3 through a method the Gemini SDK
// does not have, so both engines had stopped returning images.
// Both now use OpenAI's current image models, the replacements its
// deprecations page names (https://developers.openai.com/api/docs/deprecations):
//   standard → gpt-image-2.6-flare     (fast, medium quality)
//   premium  → gpt-image-2.6-sunburst  (detailed, high quality)
// Change the IDs in IMAGE_MODELS when OpenAI retires these.
//
// The processor (image-processor.ts) resizes and crops to the exact format,
// so we only need the closest supported shape here.

import OpenAI from 'openai'
import type { DesignFormat } from '@/lib/tools/design-registry'

export const IMAGE_MODELS = {
  standard: 'gpt-image-2.6-flare',
  premium:  'gpt-image-2.6-sunburst',
} as const

type ImageSize = '1024x1024' | '1536x1024' | '1024x1536'

const SIZE_FOR_FORMAT: Record<DesignFormat, ImageSize> = {
  square:     '1024x1024',
  logo:       '1024x1024',
  portrait:   '1024x1536',
  story:      '1024x1536',
  a4portrait: '1024x1536',
  landscape:  '1536x1024',
  thumbnail:  '1536x1024',
  banner:     '1536x1024',
}

function getOpenAI(): OpenAI {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY is not set. Add it to your Vercel environment variables.')
  }
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
}

async function generateWithOpenAI(
  prompt:  string,
  format:  DesignFormat,
  engine:  'standard' | 'premium',
): Promise<string> {
  const openai = getOpenAI()
  const response = await openai.images.generate({
    model:   IMAGE_MODELS[engine],
    prompt:  prompt.slice(0, 4000),
    size:    SIZE_FOR_FORMAT[format] ?? '1024x1024',
    quality: engine === 'premium' ? 'high' : 'medium',
    n:       1,
  } as any)
  const b64 = response.data?.[0]?.b64_json
  if (!b64) throw new Error(`${IMAGE_MODELS[engine]} returned no image data`)
  return `data:image/png;base64,${b64}`
}

// Kept for callers that import the old names.
export async function generateWithDALLE(prompt: string, format: DesignFormat, quality: 'standard' | 'hd' = 'standard'): Promise<string> {
  return generateWithOpenAI(prompt, format, quality === 'hd' ? 'premium' : 'standard')
}
export async function generateWithGemini(prompt: string, format: DesignFormat): Promise<string> {
  return generateWithOpenAI(prompt, format, 'premium')
}

// ── Main dispatch ────────────────────────────────────────────
export async function generateImage(
  prompt:  string,
  format:  DesignFormat,
  engine:  'standard' | 'premium',
): Promise<string> {
  return generateWithOpenAI(prompt, format, engine)
}
