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
