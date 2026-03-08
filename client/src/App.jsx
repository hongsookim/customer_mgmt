import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import koKR from 'antd/locale/ko_KR';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import CustomerList from './pages/CustomerList';
import CustomerDetail from './pages/CustomerDetail';
import TreatmentForm from './pages/TreatmentForm';
import Schedule from './pages/Schedule';
import Stats from './pages/Stats';
import CsvManager from './pages/CsvManager';

export default function App() {
  return (
    <ConfigProvider locale={koKR}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="customers" element={<CustomerList />} />
            <Route path="customers/:id" element={<CustomerDetail />} />
            <Route path="treatments/new" element={<TreatmentForm />} />
            <Route path="schedule" element={<Schedule />} />
            <Route path="stats" element={<Stats />} />
            <Route path="csv" element={<CsvManager />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  );
}
