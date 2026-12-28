import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { people, type PersonId } from './people';
import { projects } from './projects';

export interface Person { id: PersonId; name: string; github: string; note?: string; photo: string | null; initials: string }

export function person(id: PersonId): Person {
  const p: { name: string; github: string; note?: string } = people[id];
  const photo = `/people/${id}.webp`;
  return {
    ...p, id,
    photo: existsSync(join(process.cwd(), 'public', photo)) ? photo : null,
    initials: p.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join(''),
  };
}

/** Everyone named on at least one project, most shared projects first. */
export const collaborators = (Object.keys(people) as PersonId[])
  .map((id) => ({
    ...person(id),
    projects: projects.flatMap((p) => (p.collaborators ?? []).filter((c) => c.person === id).map((c) => ({ slug: p.slug, name: p.name, did: c.did }))),
  }))
  .filter((c) => c.projects.length > 0)
  .sort((a, b) => b.projects.length - a.projects.length);
