/**
 * Page background of each theme, for the browser bar, which cannot read CSS variables.
 * Must match --ground in global.css; scripts/checks/contrast.mjs compares them.
 */
export const GROUND = { green: '#04332A', black: '#050607' } as const;
