/**
 * One place for every Claude model ID the app calls.
 *
 * Anthropic retires model IDs on a schedule, and a call to a retired ID fails
 * (404 not_found_error). Keeping them here means one edit moves the whole app.
 * Check https://platform.claude.com/docs/en/about-claude/model-deprecations
 * before changing these, and test the JSON tools after any change.
 *
 * - main: the writer for every tool, plan and analysis (active until at least Feb 2027)
 * - fast: short, cheap jobs such as form suggestions
 */
export const AI_MODELS = {
  main: 'claude-sonnet-4-6',
  fast: 'claude-haiku-4-5',
} as const

export type AiModelRole = keyof typeof AI_MODELS
