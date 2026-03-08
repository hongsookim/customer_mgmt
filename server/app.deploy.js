const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = 4000;

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

const customersRouter = require('./routes/customers');
const treatmentsRouter = require('./routes/treatments');
const statsRouter = require('./routes/stats');
const csvIoRouter = require('./routes/csv-io');

app.use('/api/customers', customersRouter);
app.use('/api/treatments', treatmentsRouter);
app.use('/api/stats', statsRouter);
app.use('/api/csv', csvIoRouter);

// Serve React build
app.use(express.static(path.join(__dirname, 'public')));
app.get('{*path}', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});

module.exports = app;
