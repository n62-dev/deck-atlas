/** Whether this phone still holds a group of the old format, which has moved to the new version (docs/members-design.md section 8): set once at the start (`src/main.ts`). */
export const moved = $state({ old: false })
