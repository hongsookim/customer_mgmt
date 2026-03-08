const express = require('express');
const cors = require('cors');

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

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

module.exports = app;
