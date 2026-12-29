# Tanish N, portfolio

Personal site of Tanish N: computational biology and machine learning projects, with a 3D structure of HER2 you can turn and a volcano plot you can explore. Built with Astro, TypeScript, plain CSS and Three.js.

**Live site: https://tanishdevs11.github.io**

## Run it locally

Needs Node 22 or newer.

```sh
npm ci
npm run dev        # local site, updates as you edit
npm run build      # type check, then static build into dist/
npm run preview    # serve the build
```

Every push to `main` builds the site and publishes it to GitHub Pages.

## Where to edit

- **Projects:** `src/data/projects.ts`. Each metric needs a `source`.
- **Colours:** the variables at the top of `src/styles/global.css`. If you change the page background (`--ground`), change it in `src/data/theme.ts` too.
- **Experience, tech stack and links:** `src/data/site.ts`
- **Collaborators:** `src/data/people.ts`, plus `collaborators` on a project in `projects.ts`
- **Gallery:** to add an event, put its photos (`.webp`) in `public/gallery/`,
  then add a row to `src/data/gallery.ts`, newest first. The build makes the small versions.
- **Lab figures:** `src/data/lab.ts`
- **Résumé:** add `public/resume.pdf` and its section and button appear on the next build. This repo is public, so leave your phone number out of it.

Green means a result held up. Orange means it leaked or failed its control. Neither is used for anything else.

## Generated files

`npm run structure`, `figures`, `volcano`, `people` and `stills` rebuild the structure data, plot images, volcano data, collaborator photos and hero images. Their output is committed.

## Checks

Run `npm run build` first, then any `npm run test:...` script in `package.json`. They use a local copy of Chrome.
