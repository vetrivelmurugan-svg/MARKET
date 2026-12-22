import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AppProvider } from './context/AppContext.jsx';
import { Layout } from './components/Layout.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { CataloguePage } from './pages/CataloguePage.jsx';
import { MarketsPage } from './pages/MarketsPage.jsx';
import { DistrictsPage } from './pages/DistrictsPage.jsx';
import { DistrictDetailPage } from './pages/DistrictDetailPage.jsx';
import { HistoryPage } from './pages/HistoryPage.jsx';
import { CropDetailsPage } from './pages/CropDetailsPage.jsx';
import { ComparePage } from './pages/ComparePage.jsx';
import { CalculatorPage } from './pages/CalculatorPage.jsx';
import { HelpPage } from './pages/HelpPage.jsx';
import { AdminPage } from './pages/AdminPage.jsx';

function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/markets" element={<MarketsPage />} />
            <Route path="/districts" element={<DistrictsPage />} />
            <Route path="/districts/:districtId" element={<DistrictDetailPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route
              path="/vegetables"
              element={
                <CataloguePage
                  category="vegetable"
                  titleTa="காய்கறிகள்"
                  titleEn="Vegetables"
                  emoji="🥕"
                />
              }
            />
            <Route
              path="/fruits"
              element={
                <CataloguePage
                  category="fruit"
                  titleTa="பழங்கள்"
                  titleEn="Fruits"
                  emoji="🍌"
                />
              }
            />
            <Route path="/crop/:slug" element={<CropDetailsPage />} />
            <Route path="/compare" element={<ComparePage />} />
            <Route path="/calculator" element={<CalculatorPage />} />
            <Route path="/help" element={<HelpPage />} />
            <Route path="/admin" element={<AdminPage />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
