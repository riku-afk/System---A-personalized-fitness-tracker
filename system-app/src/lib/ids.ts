/** Short random ID for items inside a single document (e.g. exercises in a plan day). */
export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
