/**
 * Events for the Gallery, newest first. Photos live in public/gallery/, and `npm run build` makes the small
 * versions for the cards. The first photo of an event is the one on its card.
 */
export interface Photo {
  file: string;
  /** Describes the scene. Never names anyone. */
  alt: string;
  /** The point that stays in view when a card crops the photo to 4:3, as in CSS object-position. */
  focus?: string;
  /** Show the whole photo on the card, for a certificate or slide with text up to its edges. */
  whole?: boolean;
}
export interface GalleryEvent { date: string; title: string; place: string; text: string; photos: Photo[]; post: string }

export const postLink = (id: string) => `https://www.linkedin.com/feed/update/urn:li:activity:${id}/`;

export const gallery: GalleryEvent[] = [
  {
    date: '12 Dec 2026',
    title: 'AI Build Commons Hyderabad',
    place: 'DraperU India, Hyderabad',
    text: 'Featured builder. Presented our reverse transcriptase activity project, built with Hemalakshmi P.',
    photos: [
      { file: '2026-12-12-ai-build-commons-1.webp', alt: 'Large group photo of attendees in a packed hall, with the front row seated', focus: '68% 50%' },
      { file: '2026-12-12-ai-build-commons-2.webp', alt: 'Selfie of six people in front of a black and white DraperU backdrop' },
      { file: '2026-12-12-ai-build-commons-3.webp', alt: 'A speaker with a microphone on the DraperU India stage, next to a screen showing project results', focus: '50% 36%' },
    ],
    post: '7538245703433748482',
  },
  {
    date: '7–11 Dec 2026',
    title: 'NBWPQAI-Sec 2026, national bootcamp on post-quantum cryptography and AI/ML security',
    place: 'IIIT Hyderabad',
    text: 'Five days of lectures and hands-on sessions. Certificate of participation.',
    photos: [{ file: '2026-12-07-nbwpqai-1.webp', alt: 'Certificate of participation for the five-day NBWPQAI-Sec 2026 bootcamp at IIIT Hyderabad', whole: true }],
    post: '7542546652495220736',
  },
  {
    date: '5 Dec 2026',
    title: 'Indian Data Club Community Connect',
    place: 'EPAM Systems, Hyderabad',
    text: 'Attended talks on data engineering in the AI era.',
    photos: [{ file: '2026-12-05-indian-data-club-1.webp', alt: 'Group photo of attendees standing across the back of a training room at EPAM' }],
    post: '7536001625522511873',
  },
  {
    date: '5 Dec 2026',
    title: 'Ship with Open-Weight Models, by Airtribe',
    place: 'Novitates, HITEC City, Hyderabad',
    text: 'Hands-on session on building with open-weight models.',
    photos: [
      { file: '2026-12-05-open-weight-models-1.webp', alt: 'Group photo of attendees standing in a semicircle in an office with tall windows' },
      { file: '2026-12-05-open-weight-models-2.webp', alt: 'A speaker gesturing beside a projector screen that mentions local models', focus: '50% 50%' },
    ],
    post: '7535618752738975744',
  },
  {
    date: '28 Nov 2026',
    title: 'FDE Summit 2026',
    place: 'IIT Hyderabad',
    text: 'Talks on enterprise AI, and a workshop on testing AI agents before production.',
    photos: [
      { file: '2026-11-28-fde-summit-1.webp', alt: 'FDE Summit banner standing on a paved path beside flower beds', focus: '50% 23%' },
      { file: '2026-11-28-fde-summit-2.webp', alt: 'Tall white IIT Hyderabad monument with a map of India on it, against a grey sky', focus: '50% 14%' },
    ],
    post: '7533167815948914688',
  },
  {
    date: '27 Nov 2026',
    title: 'APAC AI for Science DevFest',
    place: 'IIIT Hyderabad',
    text: 'Sessions on medical imaging, molecular dynamics agents and AI evaluation.',
    photos: [{ file: '2026-11-27-ai-for-science-devfest-1.webp', alt: 'Five people in front of a projected AI for Science DevFest 2026 poster' }],
    post: '7533154613299093504',
  },
  {
    date: '24 Nov 2026',
    title: 'IKMC 2026, Day 2',
    place: 'ITC Kakatiya, Hyderabad',
    text: 'Attended the panel “Scale in the Age of AI”.',
    photos: [
      { file: '2026-11-24-ikmc-1.webp', alt: 'Five panellists on a hotel ballroom stage, seen from the audience under chandeliers', focus: '50% 32%' },
      { file: '2026-11-24-ikmc-2.webp', alt: 'White wall with the IKMC 2026 and IKP logos', focus: '50% 22%' },
    ],
    post: '7533184168923484160',
  },
  {
    date: '25 Apr 2026',
    title: 'AI x Bio Research Meetup',
    place: 'IISc Bengaluru',
    text: 'Selected participant. Discussed our work on machine learning for proteins.',
    photos: [{ file: '2026-04-25-ai-bio-iisc-1.webp', alt: 'About thirty people seated around a long table in a meeting room', focus: '81% 50%' }],
    post: '7454222116347891712',
  },
  {
    date: '6 Mar 2026',
    title: 'BEMLS-2026, national conference on blue economy and marine life',
    place: 'Achariya Arts and Science College, Puducherry',
    text: 'Attended sessions on marine biopolymers.',
    photos: [{ file: '2026-03-06-bemls-1.webp', alt: 'Projected title slide of the BEMLS-2026 conference, above a row of flowers', focus: '50% 60%' }],
    post: '7436802961814736896',
  },
  {
    date: 'Dec 2025',
    title: 'ML for Protein Engineering Hackathon',
    place: 'IBAB, Bengaluru',
    text: 'Competed as team Protein Prophets. Modelled an antibody against PD-1.',
    photos: [
      { file: '2025-12-ibab-hackathon-1.webp', alt: 'Group photo of participants below the IBAB sign in the reception area', focus: '50% 50%' },
      { file: '2025-12-ibab-hackathon-2.webp', alt: 'A speaker at the IBAB lectern in a wood-panelled hall, with a video call on the screen' },
    ],
    post: '7406589311279693824',
  },
  {
    date: '29 Aug 2025',
    title: 'Policy Dialogue on Quantum Computing in Biotechnology, BIRAC and DBT',
    place: 'Online',
    text: 'Attended the 4th stakeholders consultation.',
    photos: [{ file: '2025-08-29-birac-quantum-1.webp', alt: 'Title slide of the Policy Dialogue on Quantum Computing in Biotechnology', whole: true }],
    post: '7367416108405956609',
  },
];

export const alsoAttended = [
  { title: 'IQM Quantum Computers Summer School', date: '2026', text: 'Three days on quantum computing.', post: '7502011626347245568' },
  { title: 'Open Targets Hackathon', date: 'Oct 2025', text: 'Two days building a drug repurposing tool.', post: '7386822093734264833' },
  { title: 'Open Targets webinar by The Hyve', date: 'Nov 2025', text: 'Online.', post: '7393626277389398016' },
];
