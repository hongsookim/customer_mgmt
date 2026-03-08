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
