import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Compass,
  Crown,
  Gem,
  Menu,
  Search,
  Sigma,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import { EXPERT_TIPS, MECHANICS_CHAPTERS, WEIRD_SITUATIONS } from '../content';
import { cincoData, spriteMap } from '../hooks/useWikiData';
import { useSound } from '../hooks/useSound';
import { ZONE_THEME_OPTIONS, useZoneTheme } from '../hooks/useZoneTheme';
import { SearchModal } from './SearchModal';
import { Sprite } from './Sprite';

export interface NavPageEntry {
  path: string;
  label: string;
}

export function getOrderedNavPages(): NavPageEntry[] {
  return [
    { path: '/', label: 'Overview & Ontology' },
    ...MECHANICS_CHAPTERS.map((ch) => ({
      path: `/mechanics/${ch.slug}`,
      label: ch.title,
    })),
    { path: '/theorems', label: 'Formal Theorems & Proofs' },
    { path: '/effects', label: '50 Wand Effects' },
    { path: '/artifacts', label: '10 Artifacts & 80 Upgrades' },
    { path: '/animals', label: 'Animals & 20 Streak Upgrades' },
    { path: '/items', label: 'Items, Secret Room & Modals' },
    { path: '/playbook', label: 'Expert Playbook & 25 Myths' },
  ];
}

export function PagerNav({ currentPath }: { currentPath: string }) {
  const pages = getOrderedNavPages();
  const idx = pages.findIndex((p) => p.path === currentPath);
  if (idx === -1) return null;
  const prev = idx > 0 ? pages[idx - 1] : undefined;
  const next = idx < pages.length - 1 ? pages[idx + 1] : undefined;

  return (
    <nav className="pager-nav" aria-label="Chapter pagination">
      {prev ? (
        <Link to={prev.path} className="pager-card">
          <span className="pager-dir">← Previous</span>
          <span className="pager-title">{prev.label}</span>
        </Link>
      ) : (
        <div />
      )}
      {next ? (
        <Link to={next.path} className="pager-card next">
          <span className="pager-dir">Next →</span>
          <span className="pager-title">{next.label}</span>
        </Link>
      ) : (
        <div />
      )}
    </nav>
  );
}

interface SidebarSectionState {
  root: boolean;
  trunk: boolean;
  leaves: boolean;
  playbook: boolean;
}

export function Layout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { zone, setZone } = useZoneTheme();
  const { muted, toggleMute, playSound } = useSound();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [sections, setSections] = useState<SidebarSectionState>({
    root: true,
    trunk: true,
    leaves: true,
    playbook: true,
  });

  // Close mobile drawer and scroll to hash or top on navigation
  useEffect(() => {
    setDrawerOpen(false);
    if (location.hash) {
      const targetId = location.hash.slice(1);
      window.setTimeout(() => {
        document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0 });
    }
  }, [location.pathname, location.hash]);

  // Global Cmd+K / Ctrl+K / '/' shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
        return;
      }
      if (
        e.key === '/' &&
        !searchOpen &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen]);

  const toggleSection = (key: keyof SidebarSectionState) => {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="app-shell">
      <header className="topbar mosaic-watermark">
        <div className="topbar-left">
          <button
            type="button"
            className="icon-btn mobile-menu-btn"
            onClick={() => setDrawerOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
          >
            {drawerOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
          <Link to="/" className="brand-link">
            <Sprite src={spriteMap.wizard} alt="Wizard" size={26} fallbackText="CP" />
            <span>Cinco Paus</span>
            <span className="brand-badge">v1.10 Atlas</span>
          </Link>
        </div>

        <div className="topbar-center">
          <button
            type="button"
            className="search-trigger"
            onClick={() => setSearchOpen(true)}
            aria-label="Open global search"
          >
            <span className="search-trigger-left">
              <Search size={14} />
              <span>Search effects, upgrades, myths, theorems…</span>
            </span>
            <span className="kbd-pill">⌘K</span>
          </button>
        </div>

        <div className="topbar-right">
          <div className="zone-switcher" role="group" aria-label="Zone theme palette">
            {ZONE_THEME_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`zone-pill ${zone === opt.id ? 'active' : ''}`}
                onClick={() => {
                  setZone(opt.id);
                  playSound('click');
                }}
                title={`Switch accent theme to ${opt.label}`}
              >
                {opt.short}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={`icon-btn ${!muted ? 'active' : ''}`}
            onClick={toggleMute}
            title={muted ? 'Sound effects muted (click to enable)' : 'Sound effects enabled (click to mute)'}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        </div>
      </header>

      <div className="app-body">
        {drawerOpen ? (
          <div className="sidebar-backdrop" onClick={() => setDrawerOpen(false)} />
        ) : null}

        <aside className={`sidebar ${drawerOpen ? 'open' : ''}`} aria-label="Knowledge tree navigation">
          {/* Root */}
          <div className="sidebar-group">
            <button
              type="button"
              className="sidebar-group-btn"
              onClick={() => toggleSection('root')}
            >
              <span>Root · Foundation</span>
              {sections.root ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
            {sections.root ? (
              <ul className="sidebar-links">
                <li>
                  <NavLink
                    to="/"
                    end
                    className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  >
                    <span className="sidebar-link-left">
                      <Compass size={15} />
                      <span className="sidebar-link-label">Overview &amp; Ontology</span>
                    </span>
                  </NavLink>
                </li>
              </ul>
            ) : null}
          </div>

          {/* Trunk: Core Mechanics & Theorems */}
          <div className="sidebar-group">
            <button
              type="button"
              className="sidebar-group-btn"
              onClick={() => toggleSection('trunk')}
            >
              <span>Trunk · Engine &amp; Math</span>
              {sections.trunk ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
            {sections.trunk ? (
              <ul className="sidebar-links">
                {MECHANICS_CHAPTERS.map((ch) => (
                  <li key={ch.slug}>
                    <NavLink
                      to={`/mechanics/${ch.slug}`}
                      className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                    >
                      <span className="sidebar-link-left">
                        <BookOpen size={14} />
                        <span className="sidebar-link-label">{ch.title}</span>
                      </span>
                    </NavLink>
                  </li>
                ))}
                <li>
                  <NavLink
                    to="/theorems"
                    className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  >
                    <span className="sidebar-link-left">
                      <Sigma size={15} />
                      <span className="sidebar-link-label">7 Formal Theorems</span>
                    </span>
                    <span className="sidebar-count">7</span>
                  </NavLink>
                </li>
              </ul>
            ) : null}
          </div>

          {/* Leaves: Complete Encyclopedia */}
          <div className="sidebar-group">
            <button
              type="button"
              className="sidebar-group-btn"
              onClick={() => toggleSection('leaves')}
            >
              <span>Leaves · Encyclopedia</span>
              {sections.leaves ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
            {sections.leaves ? (
              <ul className="sidebar-links">
                <li>
                  <NavLink
                    to="/effects"
                    className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  >
                    <span className="sidebar-link-left">
                      <Wand2 size={15} />
                      <span className="sidebar-link-label">Wand Effects</span>
                    </span>
                    <span className="sidebar-count">{cincoData.effects.length}</span>
                  </NavLink>
                </li>
                <li>
                  <NavLink
                    to="/artifacts"
                    className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  >
                    <span className="sidebar-link-left">
                      <Sparkles size={15} />
                      <span className="sidebar-link-label">Artifacts &amp; Upgrades</span>
                    </span>
                    <span className="sidebar-count">10 / 80</span>
                  </NavLink>
                </li>
                <li>
                  <NavLink
                    to="/animals"
                    className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  >
                    <span className="sidebar-link-left">
                      <Swords size={15} />
                      <span className="sidebar-link-label">Animals &amp; Streak</span>
                    </span>
                    <span className="sidebar-count">5 / 20</span>
                  </NavLink>
                </li>
                <li>
                  <NavLink
                    to="/items"
                    className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  >
                    <span className="sidebar-link-left">
                      <Gem size={15} />
                      <span className="sidebar-link-label">Items &amp; Modals</span>
                    </span>
                    <span className="sidebar-count">{cincoData.items.length}</span>
                  </NavLink>
                </li>
              </ul>
            ) : null}
          </div>

          {/* Expert Playbook */}
          <div className="sidebar-group">
            <button
              type="button"
              className="sidebar-group-btn"
              onClick={() => toggleSection('playbook')}
            >
              <span>Mastery · Playbook</span>
              {sections.playbook ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
            {sections.playbook ? (
              <ul className="sidebar-links">
                <li>
                  <NavLink
                    to="/playbook"
                    className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  >
                    <span className="sidebar-link-left">
                      <Crown size={15} />
                      <span className="sidebar-link-label">Tips, Myths &amp; Quirks</span>
                    </span>
                    <span className="sidebar-count">
                      {EXPERT_TIPS.length + cincoData.myths.length + WEIRD_SITUATIONS.length}
                    </span>
                  </NavLink>
                </li>
              </ul>
            ) : null}
          </div>

          {/* Mobile Zone Theme Picker */}
          <div style={{ marginTop: '1.25rem', padding: '0.75rem 0.55rem 0', borderTop: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)', marginBottom: '0.45rem' }}>
              Zone Palette
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
              {ZONE_THEME_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`zone-pill ${zone === opt.id ? 'active' : ''}`}
                  onClick={() => setZone(opt.id)}
                >
                  {opt.short}
                </button>
              ))}
            </div>
          </div>
        </aside>

        <main className="main-area">{children}</main>
      </div>

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
