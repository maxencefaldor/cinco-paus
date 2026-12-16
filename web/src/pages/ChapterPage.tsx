import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Clock } from 'lucide-react';
import { CHAPTERS } from '../data/chapters';
import { BlockRenderer } from '../components/BlockRenderer';
import { DetailPager, TableOfContents } from '../components/Shell';

export function ChapterPage() {
  const { slug } = useParams<{ slug: string }>();
  const ordered = [...CHAPTERS].sort((a, b) => a.order - b.order);
  const idx = ordered.findIndex((c) => c.slug === slug);
  const chapter = idx >= 0 ? ordered[idx] : undefined;

  if (!chapter) {
    return (
      <div className="reading-article">
        <Link to="/" className="breadcrumb">
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Back to Overview</span>
        </Link>
        <h1 className="page-title">Chapter not found</h1>
        <p className="prose-p" style={{ marginTop: '0.75rem' }}>
          No guide chapter matches <code>{slug}</code>. Choose one of the five chapters from the
          sidebar to continue reading.
        </p>
      </div>
    );
  }

  const prev = idx > 0 ? ordered[idx - 1] : undefined;
  const next = idx < ordered.length - 1 ? ordered[idx + 1] : undefined;
  const tocItems = chapter.sections.map((s) => ({ id: s.id, label: s.heading }));

  return (
    <div className="reading-layout">
      <article className="reading-article">
        <Link to="/" className="breadcrumb">
          <ArrowLeft size={14} aria-hidden="true" />
          <span>All Guide Chapters</span>
        </Link>

        <header className="page-header">
          <div className="eyebrow">
            <span>{chapter.eyebrow}</span>
            <span aria-hidden="true">·</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <Clock size={12} aria-hidden="true" />
              {chapter.readingMinutes} min read
            </span>
          </div>
          <h1 className="page-title">{chapter.title}</h1>
          <p className="page-subtitle">{chapter.subtitle}</p>
        </header>

        {chapter.sections.map((section, sIdx) => (
          <section key={section.id} id={section.id} className="article-section">
            <h2 className="section-heading">
              <span className="section-num">
                {chapter.order}.{sIdx + 1}
              </span>
              <span>{section.heading}</span>
            </h2>
            <BlockRenderer blocks={section.blocks} />
          </section>
        ))}

        <DetailPager
          prev={
            prev
              ? {
                  to: `/guide/${prev.slug}`,
                  title: `${String(prev.order).padStart(2, '0')}. ${prev.title}`,
                }
              : undefined
          }
          next={
            next
              ? {
                  to: `/guide/${next.slug}`,
                  title: `${String(next.order).padStart(2, '0')}. ${next.title}`,
                }
              : {
                  to: '/playbook',
                  title: 'Expert Playbook: 30 High-Level Tactics',
                }
          }
        />
      </article>

      <TableOfContents items={tocItems} />
    </div>
  );
}
