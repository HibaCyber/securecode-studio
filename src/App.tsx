import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/src/components/layout/AppShell';
import { ModeProvider } from '@/src/context/ModeContext';
import { HomePage } from '@/src/pages/HomePage';
import {
  HistoryPlaceholderPage,
  LearnOwaspPlaceholderPage,
  LoginPlaceholderPage,
  ReportsPlaceholderPage,
  RulesPlaceholderPage,
  VulnerabilitiesPlaceholderPage,
} from '@/src/pages/PlaceholderPages';
import { ScanPage } from '@/src/pages/ScanPage';

export default function App() {
  return (
    <ModeProvider>
      <BrowserRouter>
        <AppShell>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/scan" element={<ScanPage />} />
            <Route path="/vulnerabilities" element={<VulnerabilitiesPlaceholderPage />} />
            <Route path="/rules" element={<RulesPlaceholderPage />} />
            <Route path="/reports" element={<ReportsPlaceholderPage />} />
            <Route path="/history" element={<HistoryPlaceholderPage />} />
            <Route path="/learn" element={<LearnOwaspPlaceholderPage />} />
            <Route path="/login" element={<LoginPlaceholderPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </BrowserRouter>
    </ModeProvider>
  );
}
