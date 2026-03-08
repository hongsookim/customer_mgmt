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
