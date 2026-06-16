const bcrypt = require('bcrypt');
const { query } = require('../models/BaseModel');

async function list(req, res, next) {
  try {
    const users = await query(
      `SELECT id, name, email, role, department, year, phone, avatar_url, bio, is_active, created_at
       FROM users ORDER BY created_at DESC`
    );
    res.json(users);
  } catch (error) {
    next(error);
  }
}

async function updateProfile(req, res, next) {
  try {
    const targetId = req.params.id ? Number(req.params.id) : req.user.id;
    if (req.user.role !== 'admin' && targetId !== req.user.id) {
      return res.status(403).json({ message: 'You can only update your own profile' });
    }

    const { name, department, year, phone, bio, role, is_active } = req.body;
    const avatarUrl = req.file ? `/uploads/profiles/${req.file.filename}` : req.body.avatar_url || null;
    await query(
      `UPDATE users
       SET name = COALESCE(?, name),
           department = COALESCE(?, department),
           year = COALESCE(?, year),
           phone = COALESCE(?, phone),
           bio = COALESCE(?, bio),
           avatar_url = COALESCE(?, avatar_url),
           role = IF(? = 'admin', COALESCE(?, role), role),
           is_active = IF(? = 'admin', COALESCE(?, is_active), is_active)
       WHERE id = ?`,
      [name, department, year, phone, bio, avatarUrl, req.user.role, role, req.user.role, is_active, targetId]
    );
    const [user] = await query(
      'SELECT id, name, email, role, department, year, phone, avatar_url, bio, is_active FROM users WHERE id = ?',
      [targetId]
    );
    res.json(user);
  } catch (error) {
    next(error);
  }
}

async function create(req, res, next) {
  try {
    const { name, email, password, role, department, year, phone } = req.body;
    const hash = await bcrypt.hash(password || 'password123', 10);
    const result = await query(
      `INSERT INTO users (name, email, password_hash, role, department, year, phone)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [name, email, hash, role || 'student', department || null, year || null, phone || null]
    );
    res.status(201).json({ id: result.insertId, message: 'User created' });
  } catch (error) {
    next(error);
  }
}

async function remove(req, res, next) {
  try {
    await query('DELETE FROM users WHERE id = ?', [req.params.id]);
    res.json({ message: 'User deleted' });
  } catch (error) {
    next(error);
  }
}

module.exports = { list, create, updateProfile, remove };
