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
