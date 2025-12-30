import express from 'express';
import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';
import { requireAuth } from '../middleware/auth.js';

export const reportsRouter = express.Router();

reportsRouter.post('/', requireAuth(['manager', 'admin']), async (req, res) => {
  // In a real system, enqueue a job; here respond quickly.
  const { type = 'daily', scope = 'team', period = 'current' } = req.body || {};
  return res.status(202).json({
    id: Date.now(),
    status: 'queued',
    type,
    scope,
    period
  });
});

reportsRouter.get('/:id', requireAuth(), (req, res) => {
  return res.json({
    id: req.params.id,
    status: 'ready',
    download: `/api/v1/reports/${req.params.id}/pdf`
  });
});

reportsRouter.get('/:id/pdf', requireAuth(), (_req, res) => {
  const doc = new PDFDocument();
  res.setHeader('Content-Type', 'application/pdf');
  doc.text('Employee Monitoring Report', { align: 'center' });
  doc.text(`Generated at ${new Date().toISOString()}`);
  doc.end();
  doc.pipe(res);
});

reportsRouter.get('/:id/excel', requireAuth(), async (_req, res) => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Report');
  sheet.addRow(['Metric', 'Value']);
  sheet.addRow(['Example', 100]);
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  await workbook.xlsx.write(res);
  res.end();
});









