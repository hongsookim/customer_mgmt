const express = require('express');
const router = express.Router();
const dayjs = require('dayjs');
const { readCsv, writeCsv, generateId, maskResidentNo } = require('../services/csvService');

const FILENAME = 'customers.csv';
const HEADERS = ['customer_id', 'name', 'resident_no', 'phone', 'gender', 'birth_date', 'first_visit', 'memo', 'created_at'];

router.get('/', async (req, res) => {
  try {
    let customers = await readCsv(FILENAME);
    const { search, gender } = req.query;

    if (search) {
      const q = search.toLowerCase();
      customers = customers.filter(c =>
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.customer_id.toLowerCase().includes(q)
      );
    }
    if (gender) {
      customers = customers.filter(c => c.gender === gender);
    }

    res.json(customers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const customers = await readCsv(FILENAME);
    const customer = customers.find(c => c.customer_id === req.params.id);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });
    res.json(customer);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const customers = await readCsv(FILENAME);
    const newCustomer = {
      customer_id: generateId('C', customers),
      name: req.body.name || '',
      resident_no: maskResidentNo(req.body.resident_no),
      phone: req.body.phone || '',
      gender: req.body.gender || '',
      birth_date: req.body.birth_date || '',
      first_visit: req.body.first_visit || dayjs().format('YYYY-MM-DD'),
      memo: req.body.memo || '',
      created_at: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    };
    customers.push(newCustomer);
    await writeCsv(FILENAME, HEADERS, customers);
    res.status(201).json(newCustomer);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const customers = await readCsv(FILENAME);
    const idx = customers.findIndex(c => c.customer_id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Customer not found' });

    const updated = { ...customers[idx], ...req.body };
    if (req.body.resident_no) {
      updated.resident_no = maskResidentNo(req.body.resident_no);
    }
    customers[idx] = updated;
    await writeCsv(FILENAME, HEADERS, customers);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const customers = await readCsv(FILENAME);
    const filtered = customers.filter(c => c.customer_id !== req.params.id);
    if (filtered.length === customers.length) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    await writeCsv(FILENAME, HEADERS, filtered);
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
