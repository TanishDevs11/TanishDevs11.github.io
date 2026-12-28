import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** The résumé sheet and its links appear only when public/resume.pdf exists at build time. */
export const resume = existsSync(join(process.cwd(), 'public', 'resume.pdf')) ? '/resume.pdf' : null;
