import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, Search, Volume2, VolumeX, X } from 'lucide-react';
import { CHAPTERS } from '../data/chapters';
import { EFFECTS } from '../data/effects';
import { ARTIFACTS } from '../data/artifacts';
import { CREATURES, STREAK_UPGRADES } from '../data/creatures';
import { ITEMS } from '../data/items';
import { MYTHS, WEIRD_SITUATIONS } from '../data/fieldGuide';
import { PLAYBOOK_TACTICS } from '../data/playbook';
import { THEOREMS } from '../data/theorems';
import { ZONE_METAS, useSound, useTheme } from '../hooks/useTheme';
import { SearchModal } from './SearchModal';
import { RichText } from './RichText';
import { OFFICIAL_ASSETS, Sprite } from './Sprite';

export interface TocItem {
  readonly id: string;
  readonly label: string;
}

export function TableOfContents({ items }: { readonly items: readonly TocItem[] }) {
  const [activeId, setActiveId] = useState<string>(items[0]?.id ?? '');

  useEffect(() => {
    setActiveId(items[0]?.id ?? '');
    if (items.length === 0) return;

    const elements = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-80px 0px -65% 0px', threshold: 0 },
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, [items]);

  if (items.length === 0) return null;

  return (
    <aside className="toc" aria-label="On this page">
      <div className="toc-title">On this page</div>
      <ul className="toc-list">
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              className={`toc-link ${activeId === item.id ? 'active' : ''}`}
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </aside>
  );
}

export function TraceFooter({ traceIds }: { readonly traceIds: readonly string[] }) {
  if (traceIds.length === 0) return null;
  return (
    <footer className="trace-footer" aria-label="Oracle verification references">
      <span>Verified against Cinco Paus v1.10:</span>
      {traceIds.map((id) => (
        <span key={id} className="trace-tag">
          {id}
        </span>
      ))}
    </footer>
  );
}

export interface PagerLink {
  readonly to: string;
  readonly title: string;
}

export function DetailPager({
  prev,
  next,
}: {
  readonly prev?: PagerLink;
  readonly next?: PagerLink;
}) {
  if (!prev && !next) return null;
  return (
    <nav className="pager" aria-label="Adjacent entries">
      {prev ? (
        <Link to={prev.to} className="pager-link">
          <span className="pager-dir">← Previous</span>
          <span className="pager-title">
            <RichText text={prev.title} />
          </span>
        </Link>
      ) : (
        <div />
      )}
      {next ? (
        <Link to={next.to} className="pager-link next">
          <span className="pager-dir">Next →</span>
          <span className="pager-title">
            <RichText text={next.title} />
          </span>
        </Link>
      ) : (
        <div />
      )}
    </nav>
  );
}

function getLocationLabel(pathname: string): string {
  if (pathname === '/') return 'Overview';
  if (pathname.startsWith('/guide/')) return 'Guide Chapter';
  if (pathname.startsWith('/effects')) return 'Reference · Wand Effects';
  if (pathname.startsWith('/artifacts')) return 'Reference · Artifacts';
  if (pathname.startsWith('/animals')) return 'Reference · Animals & Upgrades';
  if (pathname.startsWith('/items')) return 'Reference · Items & Modals';
  if (pathname.startsWith('/playbook')) return 'Mastery · Expert Playbook';
  if (pathname.startsWith('/theorems')) return 'Mastery · Formal Theorems';
  if (pathname.startsWith('/field-guide')) return 'Mastery · Myths & Weird Situations';
  return 'Cinco Paus v1.10';
}

export function Shell({ children }: { readonly children: ReactNode }) {
  const { pathname } = useLocation();
  const { zone, zoneMeta, setZone } = useTheme();
  const { muted, toggleMuted } = useSound();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const orderedChapters = [...CHAPTERS].sort((a, b) => a.order - b.order);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${drawerOpen ? 'open' : ''}`}
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />

      <aside className={`sidebar ${drawerOpen ? 'open' : ''}`} aria-label="Primary navigation">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Link to="/" className="sidebar-brand">
            <Sprite src={OFFICIAL_ASSETS.wizard} alt="Cinco Paus Wizard" size={30} framed="sm" />
            <div>
              <div className="sidebar-brand-title">Cinco Paus</div>
              <div className="sidebar-brand-sub">v1.10 Expert Wiki</div>
            </div>
          </Link>
          {drawerOpen && (
            <button
              type="button"
              className="menu-btn"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close navigation menu"
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>

        <nav className="nav-group" aria-label="Learn">
          <div className="nav-group-label">Learn</div>
          <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <span>Start Here</span>
          </NavLink>
          {orderedChapters.map((ch) => (
            <NavLink
              key={ch.slug}
              to={`/guide/${ch.slug}`}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              <span className="nav-link-num">{String(ch.order).padStart(2, '0')}</span>
              <span>{ch.title}</span>
            </NavLink>
          ))}
        </nav>

        <nav className="nav-group" aria-label="Reference">
          <div className="nav-group-label">Reference</div>
          <NavLink
            to="/effects"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <span>Wand Effects</span>
            <span className="nav-link-count">{EFFECTS.length}</span>
          </NavLink>
          <NavLink
            to="/artifacts"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <span>Artifacts &amp; Upgrades</span>
            <span className="nav-link-count">{ARTIFACTS.length}</span>
          </NavLink>
          <NavLink
            to="/animals"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <span>Animals &amp; Upgrades</span>
            <span className="nav-link-count">
              {CREATURES.length + STREAK_UPGRADES.length}
            </span>
          </NavLink>
          <NavLink
            to="/items"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <span>Items &amp; Modals</span>
            <span className="nav-link-count">{ITEMS.length}</span>
          </NavLink>
        </nav>

        <nav className="nav-group" aria-label="Mastery">
          <div className="nav-group-label">Mastery</div>
          <NavLink
            to="/playbook"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <span>Expert Playbook</span>
            <span className="nav-link-count">{PLAYBOOK_TACTICS.length}</span>
          </NavLink>
          <NavLink
            to="/theorems"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <span>Formal Theorems</span>
            <span className="nav-link-count">{THEOREMS.length}</span>
          </NavLink>
          <NavLink
            to="/field-guide"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <span>Myths &amp; Weird Situations</span>
            <span className="nav-link-count">
              {MYTHS.length + WEIRD_SITUATIONS.length}
            </span>
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          Palette: <strong style={{ color: 'var(--accent)' }}>{zoneMeta.nameEn}</strong> (
          {zoneMeta.namePt})<br />
          Verified against <em>Cinco Paus</em> v1.10 (<code>1.91</code>).
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="menu-btn"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={17} aria-hidden="true" />
            </button>
            <span className="topbar-location">{getLocationLabel(pathname)}</span>
          </div>

          <div className="topbar-controls">
            <div className="zone-switcher" role="group" aria-label="Zone color palette">
              {ZONE_METAS.map((z) => (
                <button
                  key={String(z.key)}
                  type="button"
                  className={`zone-swatch-btn ${zone === z.key ? 'active' : ''}`}
                  style={{ ['--swatch-color' as string]: z.accent }}
                  onClick={() => setZone(z.key)}
                  title={`${z.nameEn} (${z.namePt})`}
                  aria-label={`Switch theme to ${z.nameEn}`}
                  aria-pressed={zone === z.key}
                >
                  {z.shortLabel}
                </button>
              ))}
            </div>

            <button
              type="button"
              className={`icon-btn ${!muted ? 'active' : ''}`}
              onClick={toggleMuted}
              aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              title={muted ? 'Sound muted (click to enable)' : 'Sound enabled (click to mute)'}
            >
              {muted ? <VolumeX size={15} aria-hidden="true" /> : <Volume2 size={15} aria-hidden="true" />}
            </button>

            <button
              type="button"
              className="icon-btn search-trigger"
              onClick={() => setSearchOpen(true)}
              aria-label="Search wiki"
            >
              <span className="search-trigger-left">
                <Search size={14} aria-hidden="true" />
                <span className="search-trigger-label">Search...</span>
              </span>
              <span className="kbd-badge">⌘K</span>
            </button>
          </div>
        </header>

        <main className="main-content">{children}</main>

        <footer className="site-footer">
          <span>
            <em>Cinco Paus</em> v1.10 (<code>1.91</code>) — Official Mechanics Guide &amp; Reference
          </span>
          <span>Zero guesswork · Every rule oracle-verified</span>
        </footer>
      </div>

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
