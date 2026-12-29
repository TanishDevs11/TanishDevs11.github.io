export type Verdict = 'holds' | 'fails';

export interface Metric {
  value: string;
  label: string;
  /** Repo path the number comes from, or "brief" when Tanish supplied it directly. */
  source: string;
  /** Green or orange. Always shown with its own words, never by colour alone. */
  verdict?: { kind: Verdict; text: string };
}

export interface Figure {
  id: keyof typeof import('./figures.json');
  alt: string;
  caption: string;
}

export interface Collaborator {
  person: import('./people').PersonId;
  /** What they did on this project. */
  did: string;
}

export interface Project {
  slug: string;
  name: string;
  title: string;
  area: 'Proteins' | 'Disease' | 'Other';
  date: string;
  status: string;
  context?: string;
  /** Shown on the project and counted in the Collaborators section. */
  collaborators?: Collaborator[];
  summary: string;
  metrics: Metric[];
  tags: string[];
  repo?: string;
  question: string;
  did: string[];
  found: string[];
  failed: string[];
  tech: string[];
  figures: Figure[];
  links: { label: string; href: string }[];
  /** Files the prose was written from. */
  sources: string[];
}
