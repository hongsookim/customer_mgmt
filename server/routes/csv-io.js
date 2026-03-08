const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { readCsv, backupCsv, DATA_DIR } = require('../services/csvService');

const tempDir = path.join(__dirname, '..', 'temp');
if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

const upload = multer({ dest: tempDir });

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

router.post('/import/:type', upload.single('file'), async (req, res) => {
  try {
    const type = req.params.type;
    const filename = type === 'customers' ? 'customers.csv' : 'treatments.csv';
    const destPath = path.join(DATA_DIR, filename);

    await backupCsv(filename);

    fs.copyFileSync(req.file.path, destPath);
    fs.unlinkSync(req.file.path);

    const records = await readCsv(filename);
    res.json({ message: 'Import successful', count: records.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
