/** What an error says, for a toast or a line on the page. */
export function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}
