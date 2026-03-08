const express = require('express');
const router = express.Router();
const dayjs = require('dayjs');
const { readCsv, writeCsv, generateId } = require('../services/csvService');

const FILENAME = 'treatments.csv';
const HEADERS = ['treatment_id', 'customer_id', 'treatment_date', 'doctor', 'forehead', 'glabella', 'eye_area', 'chin', 'cheek', 'category', 'total_amount', 'next_visit', 'note', 'created_at'];

router.get('/', async (req, res) => {
  try {
    let treatments = await readCsv(FILENAME);
    const { doctor, category, from, to } = req.query;

    if (doctor) treatments = treatments.filter(t => t.doctor === doctor);
    if (category) treatments = treatments.filter(t => t.category === category);
    if (from) treatments = treatments.filter(t => t.treatment_date >= from);
    if (to) treatments = treatments.filter(t => t.treatment_date <= to);

    res.json(treatments);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/customer/:customerId', async (req, res) => {
  try {
    const treatments = await readCsv(FILENAME);
    const filtered = treatments.filter(t => t.customer_id === req.params.customerId);
    res.json(filtered.sort((a, b) => b.treatment_date.localeCompare(a.treatment_date)));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const treatments = await readCsv(FILENAME);
    const newTreatment = {
      treatment_id: generateId('T', treatments),
      customer_id: req.body.customer_id || '',
      treatment_date: req.body.treatment_date || dayjs().format('YYYY-MM-DD'),
      doctor: req.body.doctor || '',
      forehead: req.body.forehead || '',
      glabella: req.body.glabella || '',
      eye_area: req.body.eye_area || '',
      chin: req.body.chin || '',
      cheek: req.body.cheek || '',
      category: req.body.category || '',
      total_amount: req.body.total_amount || '0',
      next_visit: req.body.next_visit || '',
      note: req.body.note || '',
      created_at: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    };
    treatments.push(newTreatment);
    await writeCsv(FILENAME, HEADERS, treatments);
    res.status(201).json(newTreatment);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const treatments = await readCsv(FILENAME);
    const idx = treatments.findIndex(t => t.treatment_id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Treatment not found' });

    treatments[idx] = { ...treatments[idx], ...req.body };
    await writeCsv(FILENAME, HEADERS, treatments);
    res.json(treatments[idx]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const treatments = await readCsv(FILENAME);
    const filtered = treatments.filter(t => t.treatment_id !== req.params.id);
    if (filtered.length === treatments.length) {
      return res.status(404).json({ error: 'Treatment not found' });
    }
    await writeCsv(FILENAME, HEADERS, filtered);
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
