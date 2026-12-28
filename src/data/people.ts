/**
 * People I have built projects with. What each person did lives on the project itself
 * (`collaborators` in projects.ts), so the counts and lists are worked out from there.
 * Photos are saved to public/people/ by `npm run people`.
 */
export const people = {
  hemalakshmi: {
    name: 'Hemalakshmi P',
    github: 'https://github.com/Hemapushparaj',
    note: 'Also supported me through the HNSC internship.',
  },
  shyam: { name: 'Shyam Sundar', github: 'https://github.com/ShyamSundar2705' },
} satisfies Record<string, { name: string; github: string; note?: string }>;

export type PersonId = keyof typeof people;
