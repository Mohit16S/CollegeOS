const { query } = require('../models/BaseModel');
const { createNotification } = require('./notificationController');

async function list(req, res, next) {
  try {
    const rows = await query(
      `SELECT a.*, u.name AS student_name, u.email, e.title AS event_title, c.name AS club_name
       FROM attendance a
       JOIN users u ON u.id = a.user_id
       JOIN events e ON e.id = a.event_id
       JOIN clubs c ON c.id = e.club_id
       WHERE (? = 'admin' OR a.user_id = ? OR e.created_by = ?)
       ORDER BY a.marked_at DESC`,
      [req.user.role, req.user.id, req.user.id]
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
}

async function mark(req, res, next) {
  try {
    const { event_id, user_id, method = 'manual', status = 'present' } = req.body;
    const targetUser = user_id || req.user.id;
    const registration = await query(
      'SELECT id FROM event_registrations WHERE event_id = ? AND user_id = ? AND status = "approved"',
      [event_id, targetUser]
    );
    if (!registration.length) return res.status(400).json({ message: 'Approved registration required before attendance' });

    await query(
      `INSERT INTO attendance (event_id, user_id, marked_by, method, status)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE marked_by = VALUES(marked_by), method = VALUES(method), status = VALUES(status), marked_at = CURRENT_TIMESTAMP`,
      [event_id, targetUser, req.user.id, method, status]
    );
    await createNotification({
      userId: targetUser,
      title: 'Attendance confirmed',
      message: 'Your event attendance has been recorded.',
      type: 'success',
      createdBy: req.user.id
    });
    res.status(201).json({ message: 'Attendance marked' });
  } catch (error) {
    next(error);
  }
}

async function eventAttendance(req, res, next) {
  try {
    const rows = await query(
      `SELECT er.id AS registration_id, er.status AS registration_status,
              u.id AS user_id, u.name, u.email,
              a.status AS attendance_status, a.method, a.marked_at
       FROM event_registrations er
       JOIN users u ON u.id = er.user_id
       LEFT JOIN attendance a ON a.event_id = er.event_id AND a.user_id = er.user_id
       WHERE er.event_id = ?
       ORDER BY u.name ASC`,
      [req.params.eventId]
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
}

module.exports = { list, mark, eventAttendance };
