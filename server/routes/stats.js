const express = require('express');
const router = express.Router();
const dayjs = require('dayjs');
const { readCsv } = require('../services/csvService');

router.get('/dashboard', async (req, res) => {
  try {
    const customers = await readCsv('customers.csv');
    const treatments = await readCsv('treatments.csv');
    const today = dayjs().format('YYYY-MM-DD');
    const monthStart = dayjs().startOf('month').format('YYYY-MM-DD');

    const todayTreatments = treatments.filter(t => t.treatment_date === today);
    const monthTreatments = treatments.filter(t => t.treatment_date >= monthStart);
    const monthRevenue = monthTreatments.reduce((sum, t) => sum + (parseFloat(t.total_amount) || 0), 0);
    const upcomingVisits = treatments
      .filter(t => t.next_visit && t.next_visit >= today)
      .sort((a, b) => a.next_visit.localeCompare(b.next_visit))
      .slice(0, 10);

    const customerMap = {};
    customers.forEach(c => { customerMap[c.customer_id] = c.name; });

    const upcomingWithNames = upcomingVisits.map(t => ({
      ...t,
      customer_name: customerMap[t.customer_id] || '',
    }));

    const recentTreatments = treatments
      .sort((a, b) => b.treatment_date.localeCompare(a.treatment_date))
      .slice(0, 10)
      .map(t => ({ ...t, customer_name: customerMap[t.customer_id] || '' }));

    res.json({
      total_customers: customers.length,
      today_treatments: todayTreatments.length,
      month_treatments: monthTreatments.length,
      month_revenue: monthRevenue,
      recent_treatments: recentTreatments,
      upcoming_visits: upcomingWithNames,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/monthly', async (req, res) => {
  try {
    const treatments = await readCsv('treatments.csv');
    const year = req.query.year || dayjs().format('YYYY');

    const monthly = {};
    treatments
      .filter(t => t.treatment_date && t.treatment_date.startsWith(year))
      .forEach(t => {
        const month = t.treatment_date.substring(0, 7);
        if (!monthly[month]) monthly[month] = { month, count: 0, revenue: 0 };
        monthly[month].count++;
        monthly[month].revenue += parseFloat(t.total_amount) || 0;
      });

    res.json(Object.values(monthly).sort((a, b) => a.month.localeCompare(b.month)));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/by-doctor', async (req, res) => {
  try {
    const treatments = await readCsv('treatments.csv');
    const { from, to } = req.query;

    let filtered = treatments;
    if (from) filtered = filtered.filter(t => t.treatment_date >= from);
    if (to) filtered = filtered.filter(t => t.treatment_date <= to);

    const byDoctor = {};
    filtered.forEach(t => {
      const doc = t.doctor || '미지정';
      if (!byDoctor[doc]) byDoctor[doc] = { doctor: doc, count: 0, revenue: 0 };
      byDoctor[doc].count++;
      byDoctor[doc].revenue += parseFloat(t.total_amount) || 0;
    });

    res.json(Object.values(byDoctor));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
