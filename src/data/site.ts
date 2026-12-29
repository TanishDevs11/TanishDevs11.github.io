export const site = {
  name: 'Tanish N',
  url: 'https://tanishdevs11.github.io',
  title: 'Tanish N | Computational biology and machine learning',
  description:
    'Tanish N is a final-year B.Sc. Biotechnology student in Puducherry, India, working on protein language models, antibody epitopes, cancer RNA-seq and drug repurposing.',
  email: 'tanishpatrick@gmail.com',
};

export const links = {
  github: 'https://github.com/TanishDevs11',
  linkedin: 'https://www.linkedin.com/in/tanish11',
  proteinbase: 'https://proteinbase.com/tanishdevs11',
  alphaxiv: 'https://www.alphaxiv.org/@tanish-n',
  researchden: 'https://researchden.org/projects/rt-plm-benchmark.html',
};

export const profileLinks = [
  { label: 'LinkedIn', href: links.linkedin },
  { label: 'GitHub', href: links.github },
  { label: 'Proteinbase', href: links.proteinbase },
  { label: 'alphaXiv', href: links.alphaxiv },
];

export const sections = [
  { id: 'areas', label: 'Research areas' },
  { id: 'lab', label: 'Inside the lab' },
  { id: 'projects', label: 'All projects' },
  { id: 'collaborators', label: 'Collaborators' },
  { id: 'method', label: 'How I work' },
  { id: 'stack', label: 'Tech stack' },
  { id: 'experience', label: 'Experience and education' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'contact', label: 'Contact' },
];

export const method = [
  {
    title: 'Get the data and check it',
    text: 'Count files, match IDs, look for duplicates. For the HNSC project that meant 521 count files with none missing and none duplicated.',
    source: 'HNSC-RNAseq-Internship/README.md',
  },
  {
    title: 'Build a simple baseline first',
    text: 'Sequence length, composition, or copying the nearest neighbour. If a large model cannot beat those, I want to know early.',
    source: 'RT-plm-benchmark/README.md',
  },
  {
    title: "Split so relatives can't leak",
    text: 'Group similar sequences before splitting. In SEPIQ this took near-duplicate neighbours in training from 46.29% to 0.00%.',
    source: 'SEPIQ-2026-VHH-Epitope-Prediction/README.md',
  },
  {
    title: 'Run the controls, report what failed',
    text: 'Shuffle the labels. Feed the search pure noise. Then publish the result, including when it goes against me.',
    source: 'RT-plm-benchmark/README.md',
  },
];

export const stack = [
  { id: 'protein', label: 'Protein', items: ['ESM-2', 'AlphaFold / Multimer', 'RFdiffusion', 'ProteinMPNN', 'AutoDock Vina', 'PyMOL', 'UCSF Chimera'] },
  { id: 'genomics', label: 'Genomics', items: ['DESeq2', 'ComBat-Seq (sva)', 'clusterProfiler', 'ReactomePA', 'Biostrings', 'TCGA', 'GTEx'] },
  { id: 'ml', label: 'ML', items: ['scikit-learn', 'LightGBM', 'PyTorch', 'NumPy', 'pandas', 'SHAP'] },
  { id: 'tools', label: 'Languages and tools', items: ['Python', 'R', 'SQL', 'Bash', 'FastAPI', 'Starlette', 'React', 'Streamlit', 'Git'] },
];

export interface Entry { date: string; title: string; place: string; text?: string; links?: { label: string; href: string }[] }

export const timeline: { heading: string; entries: Entry[] }[] = [
  {
    heading: 'Experience',
    entries: [
      {
        date: 'Fall 2026',
        title: 'Research Intern',
        place: 'ResearchDen',
        text: 'Benchmarked protein language models for predicting reverse transcriptase activity, together with Hemalakshmi P. On 57 enzymes from 7 families, ESM-2 embeddings did not reliably improve predictions for unseen families.',
        links: [{ label: 'Project page', href: links.researchden }, { label: 'Team page', href: 'https://researchden.org/team.html' }],
      },
      {
        date: 'Summer 2026',
        title: 'Bioinformatics Research Intern',
        place: "St. John's Research Institute, Bengaluru, Department of Molecular Medicine",
        text: 'Built the HNSC RNA-seq pipeline. Supervisor: Dr. Madhumathy G Nair. Co-guide: Dr. Tesmine Martin.',
      },
    ],
  },
  {
    heading: 'Education',
    entries: [
      { date: 'Final year', title: 'B.Sc. Biotechnology', place: 'Indira Gandhi College of Arts and Science, Puducherry', text: 'CGPA 8.0' },
      { date: '2023', title: 'Class XII', place: 'Vivekanandha Higher Secondary School, Puducherry', text: '82.3%' },
    ],
  },
  {
    heading: 'Events',
    entries: [
      { date: '25 Apr 2026', title: 'AI x Bio Research Meetup', place: 'IISc Bangalore', text: 'Selected participant' },
      { date: '6 Mar 2026', title: 'BEMLS-2026', place: 'National conference, Puducherry' },
    ],
  },
  {
    heading: 'Training',
    entries: [
      { date: 'Nov 2025', title: 'R for Biologists', place: 'BiotechTrek' },
      { date: 'Aug to Sep 2025', title: 'Molecular Docking Workshop', place: 'BiotechTrek' },
      { date: 'Jul to Oct 2025', title: 'Python', place: 'NPTEL' },
    ],
  },
];
