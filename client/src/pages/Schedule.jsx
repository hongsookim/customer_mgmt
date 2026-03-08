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
