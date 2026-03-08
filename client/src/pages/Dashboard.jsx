import { useEffect, useState } from 'react';
import { Card, Col, Row, Statistic, Table, Tag } from 'antd';
import { UserOutlined, MedicineBoxOutlined, DollarOutlined } from '@ant-design/icons';
import { statsApi } from '../services/api';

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
    { title: '구분', dataIndex: 'category', key: 'category', render: (v) => v ? <Tag color="blue">{v}</Tag> : null },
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
