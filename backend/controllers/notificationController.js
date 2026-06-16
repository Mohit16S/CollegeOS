const { query } = require('../models/BaseModel');

async function createNotification({ userId = null, title, message, type = 'info', createdBy = null }) {
  await query(
    `INSERT INTO notifications (user_id, title, message, type, created_by)
     VALUES (?, ?, ?, ?, ?)`,
    [userId, title, message, type, createdBy]
  );
}

async function listNotifications(req, res, next) {
  try {
    const params = [];
    let where = '';
    if (req.user.role !== 'admin') {
      where = 'WHERE user_id = ? OR user_id IS NULL';
      params.push(req.user.id);
    }
    const rows = await query(
      `SELECT n.*, u.name AS target_name
       FROM notifications n
       LEFT JOIN users u ON u.id = n.user_id
       ${where}
       ORDER BY n.created_at DESC`,
      params
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
}

async function create(req, res, next) {
  try {
    const { user_id, title, message, type } = req.body;
    await createNotification({ userId: user_id || null, title, message, type, createdBy: req.user.id });
    res.status(201).json({ message: 'Notification sent' });
  } catch (error) {
    next(error);
  }
}

async function markRead(req, res, next) {
  try {
    await query('UPDATE notifications SET is_read = TRUE WHERE id = ? AND (user_id = ? OR ? = "admin")', [
      req.params.id,
      req.user.id,
      req.user.role
    ]);
    res.json({ message: 'Notification marked as read' });
  } catch (error) {
    next(error);
  }
}

async function remove(req, res, next) {
  try {
    await query('DELETE FROM notifications WHERE id = ?', [req.params.id]);
    res.json({ message: 'Notification deleted' });
  } catch (error) {
    next(error);
  }
}

module.exports = { createNotification, listNotifications, create, markRead, remove };
