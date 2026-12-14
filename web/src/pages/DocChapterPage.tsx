import { Link, useParams } from 'react-router-dom';
import { MECHANICS_CHAPTERS, THEOREMS_CHAPTER } from '../content';
import type { DocChapter } from '../types/content';
import { DocBlockRenderer } from '../components/DocBlockRenderer';
import { PagerNav } from '../components/Layout';
import { TableOfContents } from '../components/TableOfContents';

interface DocChapterPageProps {
  chapterOverride?: DocChapter;
}

export function DocChapterPage({ chapterOverride }: DocChapterPageProps) {
  const { slug } = useParams<{ slug: string }>();

  const chapter =
    chapterOverride ??
    MECHANICS_CHAPTERS.find((ch) => ch.slug === slug);

  if (!chapter) {
    return (
      <div className="page-frame">
        <div className="page-content">
          <div className="card">
            <h1>Chapter Not Found</h1>
            <p style={{ marginTop: '0.75rem' }}>
              No documentation chapter matched <code>{slug}</code>.
            </p>
            <Link to="/" className="btn btn-accent">
              Return to Overview
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const tocItems = chapter.sections.map((sec) => ({
    id: sec.id,
    heading: sec.heading,
  }));

  const currentPath =
    chapter === THEOREMS_CHAPTER ? '/theorems' : `/mechanics/${chapter.slug}`;

  const eyebrow =
    chapter.group === 'theorems'
      ? 'Formal Mathematical Atlas · 7 Theorems'
      : `Trunk · Core Mechanics · Chapter ${String(chapter.order).padStart(2, '0')} / ${String(MECHANICS_CHAPTERS.length).padStart(2, '0')}`;

  return (
    <div className="page-frame">
      <div className="page-content">
        <header className="page-header">
          <div className="page-eyebrow">{eyebrow}</div>
          <h1>{chapter.title}</h1>
          <p className="page-subtitle">{chapter.subtitle}</p>
        </header>

        <article>
          {chapter.sections.map((section) => (
            <section key={section.id} id={section.id}>
              <h2>{section.heading}</h2>
              {section.blocks.map((block, bIdx) => (
                <DocBlockRenderer key={`${section.id}-${bIdx}`} block={block} />
              ))}
            </section>
          ))}
        </article>

        <PagerNav currentPath={currentPath} />
      </div>

      <TableOfContents items={tocItems} />
    </div>
  );
}
