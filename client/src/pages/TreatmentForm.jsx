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
