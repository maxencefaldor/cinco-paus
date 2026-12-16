import fs from 'node:fs';
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import react from '@astrojs/react';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

const siteUrl = process.env.SITE_URL || 'https://maxencefaldor.github.io';
const basePath = process.env.BASE_PATH || '/';

const officialLogoUrl = new URL('./src/generated/site-logo.png', import.meta.url);
const cleanLogoUrl = new URL('./src/generated/site-logo.svg', import.meta.url);
const useOfficialLogo = process.env.CLEAN_ASSETS !== '1' && fs.existsSync(officialLogoUrl);
const logoSrc = useOfficialLogo
  ? './src/generated/site-logo.png'
  : fs.existsSync(cleanLogoUrl)
    ? './src/generated/site-logo.svg'
    : undefined;

const defaultSidebar = [
  {
    label: 'Getting Started',
    items: [
      { label: 'Overview', slug: 'index' },
      { label: 'Installation & Quickstart', slug: 'project/quickstart' },
      { label: 'Architecture & Ontology', slug: 'project/architecture' },
    ],
  },
  {
    label: 'Codebase & API',
    items: [
      { label: 'Rust Core (cinco-core)', slug: 'api/rust-core' },
      { label: 'Python & JAX RL API', slug: 'api/python-rl' },
      { label: 'Bayesian Belief & GOFAI Solver', slug: 'api/solver' },
      { label: 'Oracle Harness & Verification', slug: 'api/oracle' },
    ],
  },
  {
    label: 'Game Guide',
    items: [
      { label: '01. Turn Structure', slug: 'guide/turn-structure' },
      { label: '02. Wands & Deduction', slug: 'guide/wands-and-deduction' },
      { label: '03. Beams, Walls & Zones', slug: 'guide/beams-and-geometry' },
      { label: '04. Economy & Secret Rooms', slug: 'guide/economy-and-rooms' },
      { label: '05. Strategy & Streaks', slug: 'guide/strategy' },
      { label: '06. Tactical Rules (30)', slug: 'playbook' },
      { label: '07. Mathematical Proofs (7)', slug: 'theorems' },
      { label: '08. Edge Cases & Myths (50)', slug: 'field-guide' },
    ],
  },
  {
    label: 'Game Reference',
    items: [
      { label: 'Wand Effects (50)', slug: 'effects' },
      { label: 'Artifacts & Upgrades (10)', slug: 'artifacts' },
      { label: 'Animals & Upgrades (27)', slug: 'animals' },
      { label: 'Items & Modals (5)', slug: 'items' },
    ],
  },
];

let sidebar = defaultSidebar;
const sidebarJsonUrl = new URL('./src/generated/sidebar.json', import.meta.url);
if (fs.existsSync(sidebarJsonUrl)) {
  try {
    sidebar = JSON.parse(fs.readFileSync(sidebarJsonUrl, 'utf8'));
  } catch {
    sidebar = defaultSidebar;
  }
}

export default defineConfig({
  site: siteUrl,
  base: basePath,
  trailingSlash: 'always',
  markdown: {
    processor: unified({
      remarkPlugins: [remarkMath],
      rehypePlugins: [rehypeKatex],
    }),
  },
  integrations: [
    starlight({
      title: 'Cinco Paus Documentation',
      description:
        'Complete mechanics documentation, formal proofs, tactical rules, and full reference catalog for Cinco Paus v1.10.',
      ...(logoSrc
        ? {
            logo: {
              src: logoSrc,
              alt: 'Cinco Paus',
              replacesTitle: false,
            },
          }
        : {}),
      components: {
        ThemeSelect: './src/components/EmptyThemeSelect.astro',
        ThemeProvider: './src/components/ForceLightTheme.astro',
      },
      head: [
        {
          tag: 'link',
          attrs: {
            rel: 'preconnect',
            href: 'https://fonts.googleapis.com',
          },
        },
        {
          tag: 'link',
          attrs: {
            rel: 'preconnect',
            href: 'https://fonts.gstatic.com',
            crossorigin: '',
          },
        },
        {
          tag: 'link',
          attrs: {
            rel: 'stylesheet',
            href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap',
          },
        },
      ],
      customCss: ['katex/dist/katex.min.css', './src/styles/custom.css'],
      expressiveCode: {
        themes: ['github-light'],
        useStarlightDarkModeSwitch: false,
      },
      sidebar,
      tableOfContents: {
        minHeadingLevel: 2,
        maxHeadingLevel: 3,
      },
    }),
    react(),
  ],
});
