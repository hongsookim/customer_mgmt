# 피부과 고객 관리 프로그램 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 피부과/미용 시술 기록을 관리하는 데스크탑 웹 애플리케이션을 Express + React + Ant Design으로 구축한다.

**Architecture:** Express.js 백엔드가 CSV 파일을 읽고 쓰며 REST API를 제공하고, React 프론트엔드가 Ant Design UI로 CRUD/검색/통계를 표시한다. 데이터는 customers.csv와 treatments.csv 2개 파일로 관리한다.

**Tech Stack:** Express.js, React 18, Ant Design 5, Recharts, csv-parser, csv-writer, dayjs

---

### Task 1: Server 프로젝트 초기화

**Files:**
- Create: `server/package.json`
- Create: `server/app.js`
- Create: `server/data/customers.csv`
- Create: `server/data/treatments.csv`

**Step 1: server 디렉토리 생성 및 npm init**

```bash
cd /Users/herald/dev/customer_mgmt
mkdir -p server/data server/data/backup server/routes server/services
cd server
npm init -y
```

**Step 2: 의존성 설치**

```bash
cd /Users/herald/dev/customer_mgmt/server
npm install express cors csv-parser csv-writer dayjs multer
npm install --save-dev nodemon
```

**Step 3: package.json scripts 수정**

`server/package.json`의 scripts를 수정:
```json
{
  "scripts": {
    "start": "node app.js",
    "dev": "nodemon app.js"
  }
}
```

**Step 4: 기본 Express 서버 작성**

`server/app.js`:
```javascript
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = 4000;

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

module.exports = app;
```

**Step 5: CSV 초기 파일 생성**

`server/data/customers.csv`:
```csv
customer_id,name,resident_no,phone,gender,birth_date,first_visit,memo,created_at
```

`server/data/treatments.csv`:
```csv
treatment_id,customer_id,treatment_date,doctor,forehead,glabella,eye_area,chin,cheek,category,total_amount,next_visit,note,created_at
```

**Step 6: 서버 기동 테스트**

```bash
cd /Users/herald/dev/customer_mgmt/server
node app.js &
curl http://localhost:4000/api/health
# Expected: {"status":"ok","timestamp":"..."}
kill %1
```

**Step 7: Commit**

```bash
cd /Users/herald/dev/customer_mgmt
git add server/
git commit -m "feat: initialize Express server with health endpoint and CSV data files"
```

---

### Task 2: CSV Service 구현

**Files:**
- Create: `server/services/csvService.js`

**Step 1: csvService.js 작성**

`server/services/csvService.js`:
```javascript
const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');
const { createObjectCsvWriter } = require('csv-writer');
const dayjs = require('dayjs');

const DATA_DIR = path.join(__dirname, '..', 'data');
const BACKUP_DIR = path.join(DATA_DIR, 'backup');

// CSV 읽기
function readCsv(filename) {
  return new Promise((resolve, reject) => {
    const results = [];
    const filePath = path.join(DATA_DIR, filename);

    if (!fs.existsSync(filePath)) {
      return resolve([]);
    }

    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (data) => results.push(data))
      .on('end', () => resolve(results))
      .on('error', reject);
  });
}

// CSV 쓰기 (전체 덮어쓰기)
async function writeCsv(filename, headers, records) {
  const filePath = path.join(DATA_DIR, filename);

  // 백업 생성
  await backupCsv(filename);

  const writer = createObjectCsvWriter({
    path: filePath,
    header: headers.map(h => ({ id: h, title: h })),
  });

  await writer.writeRecords(records);
}

// 백업 생성
async function backupCsv(filename) {
  const src = path.join(DATA_DIR, filename);
  if (!fs.existsSync(src)) return;

  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }

  const timestamp = dayjs().format('YYYYMMDD_HHmmss');
  const backupName = filename.replace('.csv', `_${timestamp}.csv`);
  fs.copyFileSync(src, path.join(BACKUP_DIR, backupName));
}

// ID 생성
function generateId(prefix, records) {
  if (records.length === 0) {
    return `${prefix}0001`;
  }
  const idField = prefix === 'C' ? 'customer_id' : 'treatment_id';
  const maxNum = Math.max(...records.map(r => {
    const num = parseInt(r[idField].replace(prefix, ''), 10);
    return isNaN(num) ? 0 : num;
  }));
  return `${prefix}${String(maxNum + 1).padStart(4, '0')}`;
}

// 주민번호 마스킹
function maskResidentNo(residentNo) {
  if (!residentNo) return '';
  const clean = residentNo.replace(/[^0-9]/g, '');
  if (clean.length >= 6) {
    return clean.substring(0, 6) + '-*******';
  }
  return residentNo;
}

module.exports = { readCsv, writeCsv, generateId, maskResidentNo, DATA_DIR };
```

**Step 2: 간단한 동작 확인**

```bash
cd /Users/herald/dev/customer_mgmt/server
node -e "const csv = require('./services/csvService'); csv.readCsv('customers.csv').then(d => console.log('rows:', d.length));"
# Expected: rows: 0
```

**Step 3: Commit**

```bash
cd /Users/herald/dev/customer_mgmt
git add server/services/
git commit -m "feat: add CSV service with read/write/backup/ID generation"
```

---

### Task 3: 고객 API 라우트

**Files:**
- Create: `server/routes/customers.js`
- Modify: `server/app.js` — 라우트 등록

**Step 1: customers.js 라우트 작성**

`server/routes/customers.js`:
```javascript
const express = require('express');
const router = express.Router();
const dayjs = require('dayjs');
const { readCsv, writeCsv, generateId, maskResidentNo } = require('../services/csvService');

const FILENAME = 'customers.csv';
const HEADERS = ['customer_id', 'name', 'resident_no', 'phone', 'gender', 'birth_date', 'first_visit', 'memo', 'created_at'];

// 전체 목록 (검색/필터 지원)
router.get('/', async (req, res) => {
  try {
    let customers = await readCsv(FILENAME);
    const { search, gender } = req.query;

    if (search) {
      const q = search.toLowerCase();
      customers = customers.filter(c =>
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.customer_id.toLowerCase().includes(q)
      );
    }
    if (gender) {
      customers = customers.filter(c => c.gender === gender);
    }

    res.json(customers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 고객 상세
router.get('/:id', async (req, res) => {
  try {
    const customers = await readCsv(FILENAME);
    const customer = customers.find(c => c.customer_id === req.params.id);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });
    res.json(customer);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 등록
router.post('/', async (req, res) => {
  try {
    const customers = await readCsv(FILENAME);
    const newCustomer = {
      customer_id: generateId('C', customers),
      name: req.body.name || '',
      resident_no: maskResidentNo(req.body.resident_no),
      phone: req.body.phone || '',
      gender: req.body.gender || '',
      birth_date: req.body.birth_date || '',
      first_visit: req.body.first_visit || dayjs().format('YYYY-MM-DD'),
      memo: req.body.memo || '',
      created_at: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    };
    customers.push(newCustomer);
    await writeCsv(FILENAME, HEADERS, customers);
    res.status(201).json(newCustomer);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 수정
router.put('/:id', async (req, res) => {
  try {
    const customers = await readCsv(FILENAME);
    const idx = customers.findIndex(c => c.customer_id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Customer not found' });

    const updated = { ...customers[idx], ...req.body };
    if (req.body.resident_no) {
      updated.resident_no = maskResidentNo(req.body.resident_no);
    }
    customers[idx] = updated;
    await writeCsv(FILENAME, HEADERS, customers);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 삭제
router.delete('/:id', async (req, res) => {
  try {
    const customers = await readCsv(FILENAME);
    const filtered = customers.filter(c => c.customer_id !== req.params.id);
    if (filtered.length === customers.length) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    await writeCsv(FILENAME, HEADERS, filtered);
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
```

**Step 2: app.js에 라우트 등록**

`server/app.js`에 추가:
```javascript
const customersRouter = require('./routes/customers');
app.use('/api/customers', customersRouter);
```

**Step 3: API 테스트**

```bash
cd /Users/herald/dev/customer_mgmt/server
node app.js &
# 고객 등록
curl -X POST http://localhost:4000/api/customers -H "Content-Type: application/json" -d '{"name":"홍길동","phone":"010-1234-5678","gender":"M","resident_no":"900101-1234567"}'
# Expected: {"customer_id":"C0001","name":"홍길동","resident_no":"900101-*******",...}
# 고객 목록
curl http://localhost:4000/api/customers
# Expected: [{"customer_id":"C0001",...}]
kill %1
```

**Step 4: Commit**

```bash
cd /Users/herald/dev/customer_mgmt
git add server/routes/customers.js server/app.js
git commit -m "feat: add customer CRUD API routes"
```

---

### Task 4: 시술 API 라우트

**Files:**
- Create: `server/routes/treatments.js`
- Modify: `server/app.js` — 라우트 등록

**Step 1: treatments.js 라우트 작성**

`server/routes/treatments.js`:
```javascript
const express = require('express');
const router = express.Router();
const dayjs = require('dayjs');
const { readCsv, writeCsv, generateId } = require('../services/csvService');

const FILENAME = 'treatments.csv';
const HEADERS = ['treatment_id', 'customer_id', 'treatment_date', 'doctor', 'forehead', 'glabella', 'eye_area', 'chin', 'cheek', 'category', 'total_amount', 'next_visit', 'note', 'created_at'];

// 전체 목록 (필터 지원)
router.get('/', async (req, res) => {
  try {
    let treatments = await readCsv(FILENAME);
    const { doctor, category, from, to } = req.query;

    if (doctor) treatments = treatments.filter(t => t.doctor === doctor);
    if (category) treatments = treatments.filter(t => t.category === category);
    if (from) treatments = treatments.filter(t => t.treatment_date >= from);
    if (to) treatments = treatments.filter(t => t.treatment_date <= to);

    res.json(treatments);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 고객별 시술 이력
router.get('/customer/:customerId', async (req, res) => {
  try {
    const treatments = await readCsv(FILENAME);
    const filtered = treatments.filter(t => t.customer_id === req.params.customerId);
    res.json(filtered.sort((a, b) => b.treatment_date.localeCompare(a.treatment_date)));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 등록
router.post('/', async (req, res) => {
  try {
    const treatments = await readCsv(FILENAME);
    const newTreatment = {
      treatment_id: generateId('T', treatments),
      customer_id: req.body.customer_id || '',
      treatment_date: req.body.treatment_date || dayjs().format('YYYY-MM-DD'),
      doctor: req.body.doctor || '',
      forehead: req.body.forehead || '',
      glabella: req.body.glabella || '',
      eye_area: req.body.eye_area || '',
      chin: req.body.chin || '',
      cheek: req.body.cheek || '',
      category: req.body.category || '',
      total_amount: req.body.total_amount || '0',
      next_visit: req.body.next_visit || '',
      note: req.body.note || '',
      created_at: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    };
    treatments.push(newTreatment);
    await writeCsv(FILENAME, HEADERS, treatments);
    res.status(201).json(newTreatment);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 수정
router.put('/:id', async (req, res) => {
  try {
    const treatments = await readCsv(FILENAME);
    const idx = treatments.findIndex(t => t.treatment_id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Treatment not found' });

    treatments[idx] = { ...treatments[idx], ...req.body };
    await writeCsv(FILENAME, HEADERS, treatments);
    res.json(treatments[idx]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 삭제
router.delete('/:id', async (req, res) => {
  try {
    const treatments = await readCsv(FILENAME);
    const filtered = treatments.filter(t => t.treatment_id !== req.params.id);
    if (filtered.length === treatments.length) {
      return res.status(404).json({ error: 'Treatment not found' });
    }
    await writeCsv(FILENAME, HEADERS, filtered);
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
```

**Step 2: app.js에 라우트 등록**

`server/app.js`에 추가:
```javascript
const treatmentsRouter = require('./routes/treatments');
app.use('/api/treatments', treatmentsRouter);
```

**Step 3: Commit**

```bash
cd /Users/herald/dev/customer_mgmt
git add server/routes/treatments.js server/app.js
git commit -m "feat: add treatment CRUD API routes"
```

---

### Task 5: 통계 API 라우트

**Files:**
- Create: `server/routes/stats.js`
- Modify: `server/app.js` — 라우트 등록

**Step 1: stats.js 작성**

`server/routes/stats.js`:
```javascript
const express = require('express');
const router = express.Router();
const dayjs = require('dayjs');
const { readCsv } = require('../services/csvService');

// 대시보드 요약
router.get('/dashboard', async (req, res) => {
  try {
    const customers = await readCsv('customers.csv');
    const treatments = await readCsv('treatments.csv');
    const today = dayjs().format('YYYY-MM-DD');
    const monthStart = dayjs().startOf('month').format('YYYY-MM-DD');

    const todayTreatments = treatments.filter(t => t.treatment_date === today);
    const monthTreatments = treatments.filter(t => t.treatment_date >= monthStart);
    const monthRevenue = monthTreatments.reduce((sum, t) => sum + (parseFloat(t.total_amount) || 0), 0);
    const upcomingVisits = treatments
      .filter(t => t.next_visit && t.next_visit >= today)
      .sort((a, b) => a.next_visit.localeCompare(b.next_visit))
      .slice(0, 10);

    // 다음 방문에 고객 이름 매핑
    const customerMap = {};
    customers.forEach(c => { customerMap[c.customer_id] = c.name; });
    const upcomingWithNames = upcomingVisits.map(t => ({
      ...t,
      customer_name: customerMap[t.customer_id] || '',
    }));

    const recentTreatments = treatments
      .sort((a, b) => b.treatment_date.localeCompare(a.treatment_date))
      .slice(0, 10)
      .map(t => ({ ...t, customer_name: customerMap[t.customer_id] || '' }));

    res.json({
      total_customers: customers.length,
      today_treatments: todayTreatments.length,
      month_treatments: monthTreatments.length,
      month_revenue: monthRevenue,
      recent_treatments: recentTreatments,
      upcoming_visits: upcomingWithNames,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 월별 통계
router.get('/monthly', async (req, res) => {
  try {
    const treatments = await readCsv('treatments.csv');
    const year = req.query.year || dayjs().format('YYYY');

    const monthly = {};
    treatments
      .filter(t => t.treatment_date && t.treatment_date.startsWith(year))
      .forEach(t => {
        const month = t.treatment_date.substring(0, 7);
        if (!monthly[month]) monthly[month] = { month, count: 0, revenue: 0 };
        monthly[month].count++;
        monthly[month].revenue += parseFloat(t.total_amount) || 0;
      });

    res.json(Object.values(monthly).sort((a, b) => a.month.localeCompare(b.month)));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 원장님별 실적
router.get('/by-doctor', async (req, res) => {
  try {
    const treatments = await readCsv('treatments.csv');
    const { from, to } = req.query;

    let filtered = treatments;
    if (from) filtered = filtered.filter(t => t.treatment_date >= from);
    if (to) filtered = filtered.filter(t => t.treatment_date <= to);

    const byDoctor = {};
    filtered.forEach(t => {
      const doc = t.doctor || '미지정';
      if (!byDoctor[doc]) byDoctor[doc] = { doctor: doc, count: 0, revenue: 0 };
      byDoctor[doc].count++;
      byDoctor[doc].revenue += parseFloat(t.total_amount) || 0;
    });

    res.json(Object.values(byDoctor));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
```

**Step 2: app.js에 라우트 등록**

```javascript
const statsRouter = require('./routes/stats');
app.use('/api/stats', statsRouter);
```

**Step 3: Commit**

```bash
cd /Users/herald/dev/customer_mgmt
git add server/routes/stats.js server/app.js
git commit -m "feat: add stats API routes (dashboard, monthly, by-doctor)"
```

---

### Task 6: CSV Import/Export API

**Files:**
- Create: `server/routes/csv-io.js`
- Modify: `server/app.js` — 라우트 등록

**Step 1: csv-io.js 작성**

`server/routes/csv-io.js`:
```javascript
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { readCsv, DATA_DIR } = require('../services/csvService');

const upload = multer({ dest: path.join(__dirname, '..', 'temp') });

// CSV 내보내기
router.get('/export/:type', async (req, res) => {
  try {
    const type = req.params.type;
    const filename = type === 'customers' ? 'customers.csv' : 'treatments.csv';
    const filePath = path.join(DATA_DIR, filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }

    res.download(filePath, filename);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// CSV 가져오기
router.post('/import/:type', upload.single('file'), async (req, res) => {
  try {
    const type = req.params.type;
    const filename = type === 'customers' ? 'customers.csv' : 'treatments.csv';
    const destPath = path.join(DATA_DIR, filename);

    // 기존 파일 백업
    if (fs.existsSync(destPath)) {
      const { backupCsv } = require('../services/csvService');
    }

    // 업로드된 파일을 data 디렉토리로 이동
    fs.copyFileSync(req.file.path, destPath);
    fs.unlinkSync(req.file.path);

    const records = await readCsv(filename);
    res.json({ message: 'Import successful', count: records.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
```

**Step 2: app.js에 라우트 등록**

```javascript
const csvIoRouter = require('./routes/csv-io');
app.use('/api/csv', csvIoRouter);
```

**Step 3: Commit**

```bash
cd /Users/herald/dev/customer_mgmt
git add server/routes/csv-io.js server/app.js
git commit -m "feat: add CSV import/export API routes"
```

---

### Task 7: React 프로젝트 초기화

**Files:**
- Create: `client/` (React app via Vite)

**Step 1: Vite + React 프로젝트 생성**

```bash
cd /Users/herald/dev/customer_mgmt
npm create vite@latest client -- --template react
cd client
npm install
```

**Step 2: 의존성 설치**

```bash
cd /Users/herald/dev/customer_mgmt/client
npm install antd @ant-design/icons react-router-dom recharts dayjs axios
```

**Step 3: 디렉토리 구조 생성**

```bash
cd /Users/herald/dev/customer_mgmt/client/src
mkdir -p pages components services
```

**Step 4: API 서비스 작성**

`client/src/services/api.js`:
```javascript
import axios from 'axios';

const API = axios.create({
  baseURL: 'http://localhost:4000/api',
});

export const customerApi = {
  list: (params) => API.get('/customers', { params }),
  get: (id) => API.get(`/customers/${id}`),
  create: (data) => API.post('/customers', data),
  update: (id, data) => API.put(`/customers/${id}`, data),
  delete: (id) => API.delete(`/customers/${id}`),
};

export const treatmentApi = {
  list: (params) => API.get('/treatments', { params }),
  byCustomer: (customerId) => API.get(`/treatments/customer/${customerId}`),
  create: (data) => API.post('/treatments', data),
  update: (id, data) => API.put(`/treatments/${id}`, data),
  delete: (id) => API.delete(`/treatments/${id}`),
};

export const statsApi = {
  dashboard: () => API.get('/stats/dashboard'),
  monthly: (year) => API.get('/stats/monthly', { params: { year } }),
  byDoctor: (params) => API.get('/stats/by-doctor', { params }),
};

export const csvApi = {
  exportCsv: (type) => API.get(`/csv/export/${type}`, { responseType: 'blob' }),
  importCsv: (type, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return API.post(`/csv/import/${type}`, formData);
  },
};

export default API;
```

**Step 5: Commit**

```bash
cd /Users/herald/dev/customer_mgmt
git add client/
git commit -m "feat: initialize React client with Vite, Ant Design, and API service"
```

---

### Task 8: Layout 컴포넌트

**Files:**
- Create: `client/src/components/Layout.jsx`
- Modify: `client/src/App.jsx`

**Step 1: Layout.jsx 작성**

`client/src/components/Layout.jsx`:
```jsx
import { Layout as AntLayout, Menu } from 'antd';
import {
  DashboardOutlined,
  UserOutlined,
  MedicineBoxOutlined,
  CalendarOutlined,
  BarChartOutlined,
  ImportOutlined,
} from '@ant-design/icons';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';

const { Header, Sider, Content } = AntLayout;

const menuItems = [
  { key: '/', icon: <DashboardOutlined />, label: '대시보드' },
  { key: '/customers', icon: <UserOutlined />, label: '고객 관리' },
  { key: '/treatments/new', icon: <MedicineBoxOutlined />, label: '시술 등록' },
  { key: '/schedule', icon: <CalendarOutlined />, label: '예약 관리' },
  { key: '/stats', icon: <BarChartOutlined />, label: '통계' },
  { key: '/csv', icon: <ImportOutlined />, label: 'CSV 관리' },
];

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <AntLayout style={{ minHeight: '100vh' }}>
      <Sider breakpoint="lg" collapsedWidth="80">
        <div style={{ height: 64, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 18, fontWeight: 'bold' }}>
          피부과 관리
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <AntLayout>
        <Header style={{ background: '#fff', padding: '0 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #f0f0f0' }}>
          <h2 style={{ margin: 0 }}>피부과 고객 관리 시스템</h2>
        </Header>
        <Content style={{ margin: 24, padding: 24, background: '#fff', borderRadius: 8, minHeight: 360 }}>
          <Outlet />
        </Content>
      </AntLayout>
    </AntLayout>
  );
}
```

**Step 2: App.jsx 작성**

`client/src/App.jsx`:
```jsx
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
```

**Step 3: 빈 페이지 컴포넌트 생성 (placeholder)**

각 페이지에 빈 컴포넌트를 생성한다:
- `client/src/pages/Dashboard.jsx`
- `client/src/pages/CustomerList.jsx`
- `client/src/pages/CustomerDetail.jsx`
- `client/src/pages/TreatmentForm.jsx`
- `client/src/pages/Schedule.jsx`
- `client/src/pages/Stats.jsx`
- `client/src/pages/CsvManager.jsx`

각 파일 내용 (예: Dashboard.jsx):
```jsx
export default function Dashboard() {
  return <div>대시보드 (준비 중)</div>;
}
```

**Step 4: Commit**

```bash
cd /Users/herald/dev/customer_mgmt
git add client/
git commit -m "feat: add Layout, routing, and placeholder pages"
```

---

### Task 9: Dashboard 페이지

**Files:**
- Modify: `client/src/pages/Dashboard.jsx`

**Step 1: Dashboard.jsx 작성**

`client/src/pages/Dashboard.jsx`:
```jsx
import { useEffect, useState } from 'react';
import { Card, Col, Row, Statistic, Table, Tag } from 'antd';
import { UserOutlined, MedicineBoxOutlined, DollarOutlined, CalendarOutlined } from '@ant-design/icons';
import { statsApi } from '../services/api';
import dayjs from 'dayjs';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    statsApi.dashboard()
      .then(res => setData(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) return <div>로딩 중...</div>;

  const recentColumns = [
    { title: '시술일', dataIndex: 'treatment_date', key: 'date' },
    { title: '고객', dataIndex: 'customer_name', key: 'name' },
    { title: '원장님', dataIndex: 'doctor', key: 'doctor' },
    { title: '구분', dataIndex: 'category', key: 'category', render: (v) => <Tag color="blue">{v}</Tag> },
    { title: '금액', dataIndex: 'total_amount', key: 'amount', render: (v) => `${Number(v).toLocaleString()}원` },
  ];

  const upcomingColumns = [
    { title: '예정일', dataIndex: 'next_visit', key: 'date' },
    { title: '고객', dataIndex: 'customer_name', key: 'name' },
    { title: '원장님', dataIndex: 'doctor', key: 'doctor' },
  ];

  return (
    <div>
      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card><Statistic title="전체 고객 수" value={data.total_customers} prefix={<UserOutlined />} /></Card>
        </Col>
        <Col span={6}>
          <Card><Statistic title="오늘 시술" value={data.today_treatments} prefix={<MedicineBoxOutlined />} suffix="건" /></Card>
        </Col>
        <Col span={6}>
          <Card><Statistic title="이번 달 시술" value={data.month_treatments} prefix={<MedicineBoxOutlined />} suffix="건" /></Card>
        </Col>
        <Col span={6}>
          <Card><Statistic title="이번 달 매출" value={data.month_revenue} prefix={<DollarOutlined />} formatter={(v) => `${Number(v).toLocaleString()}원`} /></Card>
        </Col>
      </Row>

      <Row gutter={16}>
        <Col span={14}>
          <Card title="최근 시술">
            <Table dataSource={data.recent_treatments} columns={recentColumns} rowKey="treatment_id" pagination={false} size="small" />
          </Card>
        </Col>
        <Col span={10}>
          <Card title="다음 방문 예정">
            <Table dataSource={data.upcoming_visits} columns={upcomingColumns} rowKey="treatment_id" pagination={false} size="small" />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
```

**Step 2: Commit**

```bash
cd /Users/herald/dev/customer_mgmt
git add client/src/pages/Dashboard.jsx
git commit -m "feat: implement Dashboard page with stats cards and tables"
```

---

### Task 10: CustomerList 페이지

**Files:**
- Modify: `client/src/pages/CustomerList.jsx`

**Step 1: CustomerList.jsx 작성**

`client/src/pages/CustomerList.jsx`:
```jsx
import { useEffect, useState } from 'react';
import { Table, Input, Button, Space, Modal, Form, Select, message } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { customerApi } from '../services/api';

export default function CustomerList() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const navigate = useNavigate();

  const fetchCustomers = (searchQuery) => {
    setLoading(true);
    customerApi.list({ search: searchQuery })
      .then(res => setCustomers(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchCustomers(); }, []);

  const handleSearch = () => fetchCustomers(search);

  const handleCreate = async (values) => {
    try {
      await customerApi.create(values);
      message.success('고객이 등록되었습니다');
      setModalOpen(false);
      form.resetFields();
      fetchCustomers(search);
    } catch (err) {
      message.error('등록 실패: ' + err.message);
    }
  };

  const columns = [
    { title: 'ID', dataIndex: 'customer_id', key: 'id', width: 80 },
    { title: '성명', dataIndex: 'name', key: 'name', render: (text, record) => (
      <a onClick={() => navigate(`/customers/${record.customer_id}`)}>{text}</a>
    )},
    { title: '연락처', dataIndex: 'phone', key: 'phone' },
    { title: '성별', dataIndex: 'gender', key: 'gender', width: 60, render: (v) => v === 'M' ? '남' : v === 'F' ? '여' : '' },
    { title: '주민번호', dataIndex: 'resident_no', key: 'resident', width: 150 },
    { title: '최초방문', dataIndex: 'first_visit', key: 'firstVisit', width: 110 },
    { title: '메모', dataIndex: 'memo', key: 'memo', ellipsis: true },
  ];

  return (
    <div>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <Space>
          <Input
            placeholder="이름, 연락처, ID로 검색"
            value={search}
            onChange={e => setSearch(e.target.value)}
            onPressEnter={handleSearch}
            prefix={<SearchOutlined />}
            style={{ width: 300 }}
          />
          <Button onClick={handleSearch}>검색</Button>
        </Space>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>
          고객 등록
        </Button>
      </Space>

      <Table
        dataSource={customers}
        columns={columns}
        rowKey="customer_id"
        loading={loading}
        pagination={{ pageSize: 20, showSizeChanger: true, showTotal: (total) => `총 ${total}명` }}
      />

      <Modal title="고객 등록" open={modalOpen} onCancel={() => setModalOpen(false)} onOk={() => form.submit()} okText="등록" cancelText="취소">
        <Form form={form} layout="vertical" onFinish={handleCreate}>
          <Form.Item name="name" label="성명" rules={[{ required: true, message: '성명을 입력하세요' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="resident_no" label="주민번호">
            <Input placeholder="900101-1234567" />
          </Form.Item>
          <Form.Item name="phone" label="연락처" rules={[{ required: true, message: '연락처를 입력하세요' }]}>
            <Input placeholder="010-0000-0000" />
          </Form.Item>
          <Form.Item name="gender" label="성별">
            <Select options={[{ value: 'M', label: '남' }, { value: 'F', label: '여' }]} />
          </Form.Item>
          <Form.Item name="memo" label="메모">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
```

**Step 2: Commit**

```bash
cd /Users/herald/dev/customer_mgmt
git add client/src/pages/CustomerList.jsx
git commit -m "feat: implement CustomerList page with search and create modal"
```

---

### Task 11: CustomerDetail 페이지

**Files:**
- Modify: `client/src/pages/CustomerDetail.jsx`

**Step 1: CustomerDetail.jsx 작성**

`client/src/pages/CustomerDetail.jsx`:
```jsx
import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Descriptions, Table, Button, Space, Tag, Card, message, Popconfirm } from 'antd';
import { ArrowLeftOutlined, DeleteOutlined } from '@ant-design/icons';
import { customerApi, treatmentApi } from '../services/api';

export default function CustomerDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [customer, setCustomer] = useState(null);
  const [treatments, setTreatments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      customerApi.get(id),
      treatmentApi.byCustomer(id),
    ])
      .then(([cRes, tRes]) => {
        setCustomer(cRes.data);
        setTreatments(tRes.data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  const handleDelete = async () => {
    try {
      await customerApi.delete(id);
      message.success('고객이 삭제되었습니다');
      navigate('/customers');
    } catch (err) {
      message.error('삭제 실패');
    }
  };

  if (loading || !customer) return <div>로딩 중...</div>;

  const treatmentColumns = [
    { title: '시술일', dataIndex: 'treatment_date', key: 'date', width: 110 },
    { title: '원장님', dataIndex: 'doctor', key: 'doctor', width: 80 },
    { title: '이마', dataIndex: 'forehead', key: 'forehead' },
    { title: '미간', dataIndex: 'glabella', key: 'glabella' },
    { title: '눈가', dataIndex: 'eye_area', key: 'eye_area' },
    { title: '턱', dataIndex: 'chin', key: 'chin' },
    { title: '치마', dataIndex: 'cheek', key: 'cheek' },
    { title: '구분', dataIndex: 'category', key: 'category', render: (v) => v ? <Tag color="blue">{v}</Tag> : null },
    { title: '금액', dataIndex: 'total_amount', key: 'amount', render: (v) => v ? `${Number(v).toLocaleString()}원` : '' },
    { title: '비고', dataIndex: 'note', key: 'note', ellipsis: true },
  ];

  return (
    <div>
      <Space style={{ marginBottom: 16 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/customers')}>목록으로</Button>
        <Popconfirm title="정말 삭제하시겠습니까?" onConfirm={handleDelete} okText="삭제" cancelText="취소">
          <Button danger icon={<DeleteOutlined />}>고객 삭제</Button>
        </Popconfirm>
      </Space>

      <Card title="고객 정보" style={{ marginBottom: 16 }}>
        <Descriptions column={3}>
          <Descriptions.Item label="ID">{customer.customer_id}</Descriptions.Item>
          <Descriptions.Item label="성명">{customer.name}</Descriptions.Item>
          <Descriptions.Item label="연락처">{customer.phone}</Descriptions.Item>
          <Descriptions.Item label="성별">{customer.gender === 'M' ? '남' : customer.gender === 'F' ? '여' : ''}</Descriptions.Item>
          <Descriptions.Item label="주민번호">{customer.resident_no}</Descriptions.Item>
          <Descriptions.Item label="최초방문">{customer.first_visit}</Descriptions.Item>
          <Descriptions.Item label="메모" span={3}>{customer.memo}</Descriptions.Item>
        </Descriptions>
      </Card>

      <Card title={`시술 이력 (${treatments.length}건)`}>
        <Table dataSource={treatments} columns={treatmentColumns} rowKey="treatment_id" pagination={{ pageSize: 10 }} size="small" />
      </Card>
    </div>
  );
}
```

**Step 2: Commit**

```bash
cd /Users/herald/dev/customer_mgmt
git add client/src/pages/CustomerDetail.jsx
git commit -m "feat: implement CustomerDetail page with treatment history"
```

---

### Task 12: TreatmentForm 페이지

**Files:**
- Modify: `client/src/pages/TreatmentForm.jsx`

**Step 1: TreatmentForm.jsx 작성**

`client/src/pages/TreatmentForm.jsx`:
```jsx
import { useEffect, useState } from 'react';
import { Form, Input, Select, DatePicker, InputNumber, Button, Card, message, Divider } from 'antd';
import { customerApi, treatmentApi } from '../services/api';
import dayjs from 'dayjs';

export default function TreatmentForm() {
  const [form] = Form.useForm();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    customerApi.list().then(res => setCustomers(res.data)).catch(console.error);
  }, []);

  const handleSubmit = async (values) => {
    setLoading(true);
    try {
      const data = {
        ...values,
        treatment_date: values.treatment_date?.format('YYYY-MM-DD') || '',
        next_visit: values.next_visit?.format('YYYY-MM-DD') || '',
        total_amount: values.total_amount || 0,
      };
      await treatmentApi.create(data);
      message.success('시술이 등록되었습니다');
      form.resetFields();
    } catch (err) {
      message.error('등록 실패: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const categoryOptions = [
    { value: '보톡스', label: '보톡스' },
    { value: '필러', label: '필러' },
    { value: '레이저', label: '레이저' },
    { value: '스킨케어', label: '스킨케어' },
    { value: '리프팅', label: '리프팅' },
    { value: '기타', label: '기타' },
  ];

  return (
    <Card title="시술 등록">
      <Form form={form} layout="vertical" onFinish={handleSubmit} style={{ maxWidth: 800 }}>
        <Form.Item name="customer_id" label="고객 선택" rules={[{ required: true, message: '고객을 선택하세요' }]}>
          <Select
            showSearch
            placeholder="고객 이름 또는 ID로 검색"
            optionFilterProp="label"
            options={customers.map(c => ({ value: c.customer_id, label: `${c.name} (${c.customer_id})` }))}
          />
        </Form.Item>

        <Form.Item name="treatment_date" label="시술일자" rules={[{ required: true, message: '시술일자를 선택하세요' }]} initialValue={dayjs()}>
          <DatePicker style={{ width: '100%' }} />
        </Form.Item>

        <Form.Item name="doctor" label="원장님" rules={[{ required: true, message: '원장님을 입력하세요' }]}>
          <Input />
        </Form.Item>

        <Divider>시술 부위</Divider>

        <Form.Item name="forehead" label="이마"><Input placeholder="시술명/제품명" /></Form.Item>
        <Form.Item name="glabella" label="미간"><Input placeholder="시술명/제품명" /></Form.Item>
        <Form.Item name="eye_area" label="눈가"><Input placeholder="시술명/제품명" /></Form.Item>
        <Form.Item name="chin" label="턱"><Input placeholder="시술명/제품명" /></Form.Item>
        <Form.Item name="cheek" label="치마"><Input placeholder="시술명/제품명" /></Form.Item>

        <Divider>기타 정보</Divider>

        <Form.Item name="category" label="구분" rules={[{ required: true }]}>
          <Select options={categoryOptions} />
        </Form.Item>
        <Form.Item name="total_amount" label="시술 금액 (원)">
          <InputNumber style={{ width: '100%' }} min={0} step={10000} formatter={v => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} />
        </Form.Item>
        <Form.Item name="next_visit" label="다음 방문 예정일">
          <DatePicker style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="note" label="비고">
          <Input.TextArea rows={3} />
        </Form.Item>

        <Form.Item>
          <Button type="primary" htmlType="submit" loading={loading} size="large">시술 등록</Button>
        </Form.Item>
      </Form>
    </Card>
  );
}
```

**Step 2: Commit**

```bash
cd /Users/herald/dev/customer_mgmt
git add client/src/pages/TreatmentForm.jsx
git commit -m "feat: implement TreatmentForm page with body area inputs"
```

---

### Task 13: Schedule 페이지

**Files:**
- Modify: `client/src/pages/Schedule.jsx`

**Step 1: Schedule.jsx 작성**

`client/src/pages/Schedule.jsx`:
```jsx
import { useEffect, useState } from 'react';
import { Table, Tag, DatePicker, Card } from 'antd';
import { treatmentApi, customerApi } from '../services/api';
import dayjs from 'dayjs';

const { RangePicker } = DatePicker;

export default function Schedule() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState([dayjs(), dayjs().add(30, 'day')]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [tRes, cRes] = await Promise.all([
        treatmentApi.list(),
        customerApi.list(),
      ]);
      const customerMap = {};
      cRes.data.forEach(c => { customerMap[c.customer_id] = c; });

      const upcoming = tRes.data
        .filter(t => t.next_visit && t.next_visit >= range[0].format('YYYY-MM-DD') && t.next_visit <= range[1].format('YYYY-MM-DD'))
        .map(t => ({
          ...t,
          customer_name: customerMap[t.customer_id]?.name || '',
          phone: customerMap[t.customer_id]?.phone || '',
        }))
        .sort((a, b) => a.next_visit.localeCompare(b.next_visit));

      setData(upcoming);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [range]);

  const columns = [
    { title: '방문 예정일', dataIndex: 'next_visit', key: 'date', width: 120,
      render: (v) => {
        const diff = dayjs(v).diff(dayjs(), 'day');
        const color = diff <= 3 ? 'red' : diff <= 7 ? 'orange' : 'green';
        return <Tag color={color}>{v}</Tag>;
      }
    },
    { title: '고객명', dataIndex: 'customer_name', key: 'name' },
    { title: '연락처', dataIndex: 'phone', key: 'phone' },
    { title: '원장님', dataIndex: 'doctor', key: 'doctor' },
    { title: '이전 시술', dataIndex: 'category', key: 'category' },
    { title: '비고', dataIndex: 'note', key: 'note', ellipsis: true },
  ];

  return (
    <Card title="예약 관리" extra={
      <RangePicker value={range} onChange={(v) => v && setRange(v)} />
    }>
      <Table dataSource={data} columns={columns} rowKey="treatment_id" loading={loading}
        pagination={{ pageSize: 20, showTotal: (total) => `총 ${total}건` }} />
    </Card>
  );
}
```

**Step 2: Commit**

```bash
cd /Users/herald/dev/customer_mgmt
git add client/src/pages/Schedule.jsx
git commit -m "feat: implement Schedule page with upcoming visits"
```

---

### Task 14: Stats 페이지

**Files:**
- Modify: `client/src/pages/Stats.jsx`

**Step 1: Stats.jsx 작성**

`client/src/pages/Stats.jsx`:
```jsx
import { useEffect, useState } from 'react';
import { Card, Row, Col, Select } from 'antd';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { statsApi } from '../services/api';
import dayjs from 'dayjs';

const COLORS = ['#1890ff', '#52c41a', '#faad14', '#f5222d', '#722ed1', '#13c2c2'];

export default function Stats() {
  const [monthly, setMonthly] = useState([]);
  const [byDoctor, setByDoctor] = useState([]);
  const [year, setYear] = useState(dayjs().format('YYYY'));

  useEffect(() => {
    statsApi.monthly(year).then(res => setMonthly(res.data)).catch(console.error);
    statsApi.byDoctor({ from: `${year}-01-01`, to: `${year}-12-31` }).then(res => setByDoctor(res.data)).catch(console.error);
  }, [year]);

  const years = Array.from({ length: 5 }, (_, i) => dayjs().subtract(i, 'year').format('YYYY'));

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <Select value={year} onChange={setYear} style={{ width: 120 }}
          options={years.map(y => ({ value: y, label: `${y}년` }))} />
      </div>

      <Row gutter={16}>
        <Col span={14}>
          <Card title="월별 시술 건수 / 매출">
            <ResponsiveContainer width="100%" height={350}>
              <BarChart data={monthly}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis yAxisId="left" />
                <YAxis yAxisId="right" orientation="right" />
                <Tooltip formatter={(value, name) => name === 'revenue' ? `${Number(value).toLocaleString()}원` : `${value}건`} />
                <Legend />
                <Bar yAxisId="left" dataKey="count" fill="#1890ff" name="시술 건수" />
                <Bar yAxisId="right" dataKey="revenue" fill="#52c41a" name="매출" />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </Col>
        <Col span={10}>
          <Card title="원장님별 실적">
            <ResponsiveContainer width="100%" height={350}>
              <PieChart>
                <Pie data={byDoctor} dataKey="count" nameKey="doctor" cx="50%" cy="50%" outerRadius={100} label={({ doctor, count }) => `${doctor}: ${count}건`}>
                  {byDoctor.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(value) => `${value}건`} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
```

**Step 2: Commit**

```bash
cd /Users/herald/dev/customer_mgmt
git add client/src/pages/Stats.jsx
git commit -m "feat: implement Stats page with monthly and doctor charts"
```

---

### Task 15: CsvManager 페이지

**Files:**
- Modify: `client/src/pages/CsvManager.jsx`

**Step 1: CsvManager.jsx 작성**

`client/src/pages/CsvManager.jsx`:
```jsx
import { Card, Button, Upload, Space, message, Divider } from 'antd';
import { DownloadOutlined, UploadOutlined } from '@ant-design/icons';
import { csvApi } from '../services/api';

export default function CsvManager() {
  const handleExport = async (type) => {
    try {
      const res = await csvApi.exportCsv(type);
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${type}.csv`;
      link.click();
      window.URL.revokeObjectURL(url);
      message.success(`${type}.csv 다운로드 완료`);
    } catch (err) {
      message.error('다운로드 실패');
    }
  };

  const handleImport = (type) => ({
    beforeUpload: async (file) => {
      try {
        const res = await csvApi.importCsv(type, file);
        message.success(`가져오기 완료: ${res.data.count}건`);
      } catch (err) {
        message.error('가져오기 실패');
      }
      return false;
    },
    accept: '.csv',
    showUploadList: false,
  });

  return (
    <div>
      <Card title="CSV 내보내기">
        <Space>
          <Button icon={<DownloadOutlined />} onClick={() => handleExport('customers')}>고객 데이터 내보내기</Button>
          <Button icon={<DownloadOutlined />} onClick={() => handleExport('treatments')}>시술 데이터 내보내기</Button>
        </Space>
      </Card>

      <Divider />

      <Card title="CSV 가져오기">
        <Space>
          <Upload {...handleImport('customers')}><Button icon={<UploadOutlined />}>고객 데이터 가져오기</Button></Upload>
          <Upload {...handleImport('treatments')}><Button icon={<UploadOutlined />}>시술 데이터 가져오기</Button></Upload>
        </Space>
      </Card>
    </div>
  );
}
```

**Step 2: Commit**

```bash
cd /Users/herald/dev/customer_mgmt
git add client/src/pages/CsvManager.jsx
git commit -m "feat: implement CsvManager page with import/export"
```

---

### Task 16: 통합 테스트 및 마무리

**Step 1: CSS 정리 — index.css에서 불필요한 Vite 기본 스타일 제거**

`client/src/index.css`를 비워두거나 최소화:
```css
body {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
```

`client/src/main.jsx`에서 Ant Design CSS import:
```jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
```

**Step 2: 서버 + 클라이언트 동시 기동 확인**

```bash
# 터미널 1: 서버
cd /Users/herald/dev/customer_mgmt/server && npm run dev

# 터미널 2: 클라이언트
cd /Users/herald/dev/customer_mgmt/client && npm run dev
```

브라우저에서 `http://localhost:5173` 접속 확인.

**Step 3: 최종 Commit**

```bash
cd /Users/herald/dev/customer_mgmt
git add .
git commit -m "feat: finalize customer management app with all pages and styling"
```
