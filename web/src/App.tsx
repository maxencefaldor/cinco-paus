import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { SoundProvider, ThemeProvider } from './hooks/useTheme';
import { Shell } from './components/Shell';
import { HomePage } from './pages/HomePage';
import { ChapterPage } from './pages/ChapterPage';
import { EffectDetailPage, EffectsOverviewPage } from './pages/EffectsPage';
import { ArtifactDetailPage, ArtifactsOverviewPage } from './pages/ArtifactsPage';
import {
  AnimalsOverviewPage,
  CreatureDetailPage,
  StreakUpgradeDetailPage,
} from './pages/AnimalsPage';
import { ItemDetailPage, ItemsOverviewPage } from './pages/ItemsPage';
import {
  FieldGuideOverviewPage,
  MythDetailPage,
  WeirdSituationDetailPage,
} from './pages/FieldGuidePage';
import { PlaybookDetailPage, PlaybookOverviewPage } from './pages/PlaybookPage';
import { TheoremDetailPage, TheoremsOverviewPage } from './pages/TheoremsPage';

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, hash]);

  return null;
}

export function App() {
  return (
    <BrowserRouter>
      <SoundProvider>
        <ThemeProvider>
          <ScrollToTop />
          <Shell>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/guide/:slug" element={<ChapterPage />} />

              <Route path="/effects" element={<EffectsOverviewPage />} />
              <Route path="/effects/:id" element={<EffectDetailPage />} />

              <Route path="/artifacts" element={<ArtifactsOverviewPage />} />
              <Route path="/artifacts/:id" element={<ArtifactDetailPage />} />

              <Route path="/animals" element={<AnimalsOverviewPage />} />
              <Route path="/animals/upgrades/:id" element={<StreakUpgradeDetailPage />} />
              <Route path="/animals/:slug" element={<CreatureDetailPage />} />

              <Route path="/items" element={<ItemsOverviewPage />} />
              <Route path="/items/:slug" element={<ItemDetailPage />} />

              <Route path="/playbook" element={<PlaybookOverviewPage />} />
              <Route path="/playbook/:slug" element={<PlaybookDetailPage />} />

              <Route path="/theorems" element={<TheoremsOverviewPage />} />
              <Route path="/theorems/:slug" element={<TheoremDetailPage />} />

              <Route path="/field-guide" element={<FieldGuideOverviewPage />} />
              <Route path="/field-guide/myths/:slug" element={<MythDetailPage />} />
              <Route path="/field-guide/weird/:slug" element={<WeirdSituationDetailPage />} />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Shell>
        </ThemeProvider>
      </SoundProvider>
    </BrowserRouter>
  );
}

export default App;
