const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');
const { createObjectCsvWriter } = require('csv-writer');
const dayjs = require('dayjs');

const DATA_DIR = path.join(__dirname, '..', 'data');
const BACKUP_DIR = path.join(DATA_DIR, 'backup');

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

async function writeCsv(filename, headers, records) {
  const filePath = path.join(DATA_DIR, filename);

  await backupCsv(filename);

  const writer = createObjectCsvWriter({
    path: filePath,
    header: headers.map(h => ({ id: h, title: h })),
  });

  await writer.writeRecords(records);
}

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

function maskResidentNo(residentNo) {
  if (!residentNo) return '';
  const clean = residentNo.replace(/[^0-9]/g, '');
  if (clean.length >= 6) {
    return clean.substring(0, 6) + '-*******';
  }
  return residentNo;
}

module.exports = { readCsv, writeCsv, backupCsv, generateId, maskResidentNo, DATA_DIR };
