const { query } = require('../models/BaseModel');
const { createNotification } = require('./notificationController');

async function list(req, res, next) {
  try {
    const clubs = await query(
      `SELECT c.*,
              f.name AS faculty_name,
              COUNT(DISTINCT cm.id) AS member_count,
              COUNT(DISTINCT e.id) AS event_count
       FROM clubs c
       LEFT JOIN users f ON f.id = c.faculty_coordinator_id
       LEFT JOIN club_members cm ON cm.club_id = c.id AND cm.status = 'approved'
       LEFT JOIN events e ON e.club_id = c.id
       GROUP BY c.id
       ORDER BY c.created_at DESC`
    );
    res.json(clubs);
  } catch (error) {
    next(error);
  }
}

async function create(req, res, next) {
  try {
    const { name, description, faculty_coordinator_id, status } = req.body;
    const logoUrl = req.file ? `/uploads/clubs/${req.file.filename}` : null;
    const result = await query(
      `INSERT INTO clubs (name, description, logo_url, faculty_coordinator_id, status, created_by)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [name, description, logoUrl, faculty_coordinator_id || null, status || 'active', req.user.id]
    );
    res.status(201).json({ id: result.insertId, message: 'Club created' });
  } catch (error) {
    next(error);
  }
}

async function update(req, res, next) {
  try {
    const { name, description, faculty_coordinator_id, status } = req.body;
    const logoUrl = req.file ? `/uploads/clubs/${req.file.filename}` : req.body.logo_url || null;
    await query(
      `UPDATE clubs
       SET name = COALESCE(?, name),
           description = COALESCE(?, description),
           logo_url = COALESCE(?, logo_url),
           faculty_coordinator_id = COALESCE(?, faculty_coordinator_id),
           status = COALESCE(?, status)
       WHERE id = ?`,
      [name, description, logoUrl, faculty_coordinator_id, status, req.params.id]
    );
    res.json({ message: 'Club updated' });
  } catch (error) {
    next(error);
  }
}

async function remove(req, res, next) {
  try {
    await query('DELETE FROM clubs WHERE id = ?', [req.params.id]);
    res.json({ message: 'Club deleted' });
  } catch (error) {
    next(error);
  }
}

async function join(req, res, next) {
  try {
    await query(
      `INSERT INTO club_members (club_id, user_id, status)
       VALUES (?, ?, 'pending')
       ON DUPLICATE KEY UPDATE status = IF(status = 'rejected', 'pending', status)`,
      [req.params.id, req.user.id]
    );
    await createNotification({
      userId: req.user.id,
      title: 'Club request submitted',
      message: 'Your club membership request is waiting for approval.',
      type: 'success',
      createdBy: req.user.id
    });
    res.status(201).json({ message: 'Club join request submitted' });
  } catch (error) {
    next(error);
  }
}

async function members(req, res, next) {
  try {
    const rows = await query(
      `SELECT cm.*, u.name, u.email, u.department, u.year
       FROM club_members cm
       JOIN users u ON u.id = cm.user_id
       WHERE cm.club_id = ?
       ORDER BY cm.joined_at DESC`,
      [req.params.id]
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
}

async function updateMember(req, res, next) {
  try {
    const { status, member_role } = req.body;
    await query(
      `UPDATE club_members
       SET status = COALESCE(?, status),
           member_role = COALESCE(?, member_role),
           approved_by = ?
       WHERE id = ?`,
      [status, member_role, req.user.id, req.params.memberId]
    );
    res.json({ message: 'Club member updated' });
  } catch (error) {
    next(error);
  }
}

async function assignHead(req, res, next) {
  try {
    const { user_id } = req.body;
    await query('UPDATE users SET role = "club_head" WHERE id = ?', [user_id]);
    await query(
      `INSERT INTO club_heads (club_id, user_id, assigned_by)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE assigned_by = VALUES(assigned_by), assigned_at = CURRENT_TIMESTAMP`,
      [req.params.id, user_id, req.user.id]
    );
    await query(
      `INSERT INTO club_members (club_id, user_id, member_role, status, approved_by)
       VALUES (?, ?, 'lead', 'approved', ?)
       ON DUPLICATE KEY UPDATE member_role = 'lead', status = 'approved', approved_by = VALUES(approved_by)`,
      [req.params.id, user_id, req.user.id]
    );
    res.json({ message: 'Club head assigned' });
  } catch (error) {
    next(error);
  }
}

module.exports = { list, create, update, remove, join, members, updateMember, assignHead };
