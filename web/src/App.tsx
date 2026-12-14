import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { THEOREMS_CHAPTER } from './content';
import { SoundProvider } from './hooks/useSound';
import { ZoneThemeProvider } from './hooks/useZoneTheme';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { DocChapterPage } from './pages/DocChapterPage';
import { EffectsPage } from './pages/EffectsPage';
import { ArtifactsPage } from './pages/ArtifactsPage';
import { AnimalsPage } from './pages/AnimalsPage';
import { ItemsModalsPage } from './pages/ItemsModalsPage';
import { PlaybookPage } from './pages/PlaybookPage';

export function App() {
  return (
    <ZoneThemeProvider>
      <SoundProvider>
        <BrowserRouter>
          <Layout>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/mechanics/:slug" element={<DocChapterPage />} />
              <Route
                path="/theorems"
                element={<DocChapterPage chapterOverride={THEOREMS_CHAPTER} />}
              />
              <Route path="/effects" element={<EffectsPage />} />
              <Route path="/artifacts" element={<ArtifactsPage />} />
              <Route path="/animals" element={<AnimalsPage />} />
              <Route path="/items" element={<ItemsModalsPage />} />
              <Route path="/playbook" element={<PlaybookPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </BrowserRouter>
      </SoundProvider>
    </ZoneThemeProvider>
  );
}

export default App;
