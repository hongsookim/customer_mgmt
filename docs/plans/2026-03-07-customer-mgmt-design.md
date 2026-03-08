# 피부과 고객 관리 프로그램 설계

> 작성일: 2026-03-07

## 개요

피부과/미용 시술 기록을 관리하는 데스크탑 웹 애플리케이션.
원장님 + 직원 2-3명이 localhost에서 사용하며, 데이터는 CSV로 관리한다.

## 기술 스택

| 항목 | 선택 |
|------|------|
| 백엔드 | Express.js |
| 프론트엔드 | React + Ant Design |
| 차트 | Recharts |
| 데이터 | CSV (csv-parser, csv-writer) |
| 실행 환경 | Windows, localhost only |

## 아키텍처

```
Browser (localhost:3000)  →  React + Ant Design
        ↕ REST API
Express.js (localhost:4000)
        ↕ csv-parser / csv-writer
data/customers.csv + data/treatments.csv
```

## 데이터 모델

### customers.csv

| 필드 | 타입 | 설명 |
|------|------|------|
| customer_id | string | 자동 생성 (C0001~) |
| name | string | 성명 |
| resident_no | string | 주민번호 (마스킹: 앞 6자리만) |
| phone | string | 연락처 |
| gender | string | 성별 (M/F) |
| birth_date | string | 생년월일 |
| first_visit | date | 최초 방문일 |
| memo | string | 고객 메모 |
| created_at | datetime | 등록일시 |

### treatments.csv

| 필드 | 타입 | 설명 |
|------|------|------|
| treatment_id | string | 자동 생성 (T00001~) |
| customer_id | string | 고객 ID (FK) |
| treatment_date | date | 시술일자 |
| doctor | string | 원장님/시술자 |
| forehead | string | 이마 시술명/제품명 |
| glabella | string | 미간 시술명/제품명 |
| eye_area | string | 눈가 시술명/제품명 |
| chin | string | 턱 시술명/제품명 |
| cheek | string | 치마(볼/광대) 시술명/제품명 |
| category | string | 구분 (보톡스/필러/레이저 등) |
| total_amount | number | 시술 금액 |
| next_visit | date | 다음 방문 예정일 |
| note | string | 비고 |
| created_at | datetime | 등록일시 |

## 화면 구성

1. **대시보드** — 오늘 시술 건수, 이번 달 매출, 최근 시술 목록, 다음 방문 예정 고객
2. **고객 목록** — 검색/필터, Ant Design Table, 고객 클릭 시 상세+시술이력
3. **고객 상세** — 고객 정보 + 시술 이력 타임라인
4. **시술 등록** — 고객 선택 → 부위별 시술명 입력 → 저장
5. **예약 관리** — 다음 방문 예정 고객 캘린더 뷰
6. **통계** — 월별 시술 건수, 서비스별 매출, 원장님별 실적 차트
7. **CSV 가져오기/내보내기** — 기존 데이터 import, 데이터 export

## 디렉토리 구조

```
customer_mgmt/
├── server/
│   ├── package.json
│   ├── app.js
│   ├── routes/
│   │   ├── customers.js
│   │   ├── treatments.js
│   │   ├── stats.js
│   │   └── csv-io.js
│   ├── services/
│   │   └── csvService.js
│   └── data/
│       ├── customers.csv
│       └── treatments.csv
├── client/
│   ├── package.json
│   ├── src/
│   │   ├── App.jsx
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx
│   │   │   ├── CustomerList.jsx
│   │   │   ├── CustomerDetail.jsx
│   │   │   ├── TreatmentForm.jsx
│   │   │   ├── Schedule.jsx
│   │   │   └── Stats.jsx
│   │   ├── components/
│   │   │   ├── Layout.jsx
│   │   │   ├── SearchBar.jsx
│   │   │   └── Charts.jsx
│   │   └── services/
│   │       └── api.js
│   └── public/
└── README.md
```

## 보안

| 항목 | 처리 |
|------|------|
| 주민번호 | CSV 저장 시 마스킹 (앞 6자리만, `900101-*******`) |
| 접근 제어 | 간단한 비밀번호 로그인 (localhost 전용) |
| 백업 | CSV 수정 시 자동 백업 (`data/backup/`) |

## API 엔드포인트

### 고객
- `GET /api/customers` — 전체 목록 (검색/필터 쿼리 지원)
- `GET /api/customers/:id` — 고객 상세
- `POST /api/customers` — 등록
- `PUT /api/customers/:id` — 수정
- `DELETE /api/customers/:id` — 삭제

### 시술
- `GET /api/treatments` — 전체 목록
- `GET /api/treatments/customer/:id` — 고객별 시술 이력
- `POST /api/treatments` — 등록
- `PUT /api/treatments/:id` — 수정
- `DELETE /api/treatments/:id` — 삭제

### 통계
- `GET /api/stats/dashboard` — 대시보드 요약
- `GET /api/stats/monthly` — 월별 통계
- `GET /api/stats/by-doctor` — 원장님별 실적

### CSV I/O
- `POST /api/csv/import` — CSV 가져오기
- `GET /api/csv/export/:type` — CSV 내보내기
