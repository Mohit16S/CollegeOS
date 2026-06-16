const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');
const { query } = require('../models/BaseModel');
const { createNotification } = require('./notificationController');

function certificatePath(code) {
  return path.join(__dirname, '..', 'certificates', `${code}.pdf`);
}

async function list(req, res, next) {
  try {
    const rows = await query(
      `SELECT cert.*, u.name AS student_name, e.title AS event_name, c.name AS club_name
       FROM certificates cert
       JOIN users u ON u.id = cert.user_id
       JOIN events e ON e.id = cert.event_id
       JOIN clubs c ON c.id = cert.club_id
       WHERE (? = 'admin' OR cert.user_id = ? OR e.created_by = ?)
       ORDER BY cert.issued_at DESC`,
      [req.user.role, req.user.id, req.user.id]
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
}

async function generate(req, res, next) {
  try {
    const { event_id } = req.body;
    const user_id = req.user.role === 'student' ? req.user.id : req.body.user_id;
    if (!user_id) return res.status(400).json({ message: 'Student user id is required' });
    const [record] = await query(
      `SELECT u.name AS student_name, e.id AS event_id, e.title AS event_name, e.event_date,
              c.id AS club_id, c.name AS club_name
       FROM attendance a
       JOIN users u ON u.id = a.user_id
       JOIN events e ON e.id = a.event_id
       JOIN clubs c ON c.id = e.club_id
       WHERE a.event_id = ? AND a.user_id = ? AND a.status = 'present'`,
      [event_id, user_id]
    );
    if (!record) return res.status(400).json({ message: 'Present attendance is required to generate a certificate' });

    const existing = await query('SELECT * FROM certificates WHERE event_id = ? AND user_id = ?', [event_id, user_id]);
    if (existing.length) return res.json(existing[0]);

    const code = `CERT-${event_id}-${user_id}-${Date.now()}`;
    const verificationUrl = `${process.env.APP_URL || 'http://localhost:5000'}/api/certificates/verify/${code}`;
    const qrDataUrl = await QRCode.toDataURL(verificationUrl);
    const pdfUrl = `/certificates/${code}.pdf`;
    const outputPath = certificatePath(code);

    await new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 50 });
      const stream = fs.createWriteStream(outputPath);
      doc.pipe(stream);
      doc.rect(20, 20, 802, 555).lineWidth(3).stroke('#2f80ed');
      doc.fillColor('#111827').fontSize(28).text('Certificate of Participation', { align: 'center' });
      doc.moveDown(1.5);
      doc.fontSize(14).fillColor('#64748b').text('This certificate is proudly presented to', { align: 'center' });
      doc.moveDown(0.4);
      doc.fontSize(34).fillColor('#111827').text(record.student_name, { align: 'center' });
      doc.moveDown(0.8);
      doc.fontSize(15).fillColor('#334155').text(`for participating in "${record.event_name}" organized by ${record.club_name}.`, {
        align: 'center'
      });
      doc.moveDown(0.5);
      doc.text(`Event Date: ${new Date(record.event_date).toDateString()}`, { align: 'center' });
      doc.image(qrDataUrl, 670, 360, { width: 95 });
      doc.fontSize(10).fillColor('#64748b').text('Scan to verify', 665, 458, { width: 110, align: 'center' });
      doc.fontSize(12).fillColor('#111827').text('Faculty Coordinator', 90, 455);
      doc.text('Club Head', 340, 455);
      doc.text('College Seal', 585, 455);
      doc.fontSize(9).fillColor('#64748b').text(`Certificate ID: ${code}`, 50, 520);
      doc.end();
      stream.on('finish', resolve);
      stream.on('error', reject);
    });

    const result = await query(
      `INSERT INTO certificates (certificate_code, event_id, user_id, club_id, pdf_url, verification_url, issued_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [code, event_id, user_id, record.club_id, pdfUrl, verificationUrl, req.user.id]
    );
    await createNotification({
      userId: user_id,
      title: 'Certificate generated',
      message: `Your certificate for ${record.event_name} is ready.`,
      type: 'success',
      createdBy: req.user.id
    });
    res.status(201).json({ id: result.insertId, certificate_code: code, pdf_url: pdfUrl, verification_url: verificationUrl });
  } catch (error) {
    next(error);
  }
}

async function verify(req, res, next) {
  try {
    const [cert] = await query(
      `SELECT cert.certificate_code, cert.issued_at, u.name AS student_name, e.title AS event_name, c.name AS club_name
       FROM certificates cert
       JOIN users u ON u.id = cert.user_id
       JOIN events e ON e.id = cert.event_id
       JOIN clubs c ON c.id = cert.club_id
       WHERE cert.certificate_code = ?`,
      [req.params.code]
    );
    if (!cert) return res.status(404).json({ valid: false, message: 'Certificate not found' });
    res.json({ valid: true, certificate: cert });
  } catch (error) {
    next(error);
  }
}

async function remove(req, res, next) {
  try {
    const [cert] = await query('SELECT certificate_code FROM certificates WHERE id = ?', [req.params.id]);
    await query('DELETE FROM certificates WHERE id = ?', [req.params.id]);
    if (cert) {
      const file = certificatePath(cert.certificate_code);
      if (fs.existsSync(file)) fs.unlinkSync(file);
    }
    res.json({ message: 'Certificate deleted' });
  } catch (error) {
    next(error);
  }
}

module.exports = { list, generate, verify, remove };
