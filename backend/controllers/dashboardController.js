const { query } = require('../models/BaseModel');

async function stats(req, res, next) {
  try {
    const userId = req.user.id;
    const role = req.user.role;
    const [[users], [clubs], [events], [registrations], [attendance], [certificates], recentEvents, notifications] =
      await Promise.all([
        query('SELECT COUNT(*) AS total FROM users'),
        query('SELECT COUNT(*) AS total FROM clubs'),
        query('SELECT COUNT(*) AS total FROM events WHERE ? = "admin" OR created_by = ?', [role, userId]),
        query(
          `SELECT COUNT(*) AS total FROM event_registrations er
           JOIN events e ON e.id = er.event_id
           WHERE ? = 'admin' OR er.user_id = ? OR e.created_by = ?`,
          [role, userId, userId]
        ),
        query(
          `SELECT COUNT(*) AS total FROM attendance a
           JOIN events e ON e.id = a.event_id
           WHERE ? = 'admin' OR a.user_id = ? OR e.created_by = ?`,
          [role, userId, userId]
        ),
        query(
          `SELECT COUNT(*) AS total FROM certificates cert
           JOIN events e ON e.id = cert.event_id
           WHERE ? = 'admin' OR cert.user_id = ? OR e.created_by = ?`,
          [role, userId, userId]
        ),
        query(
          `SELECT e.id, e.title, e.event_date, e.start_time, e.status, c.name AS club_name
           FROM events e JOIN clubs c ON c.id = e.club_id
           WHERE e.event_date >= CURDATE()
           ORDER BY e.event_date ASC LIMIT 6`
        ),
        query(
          `SELECT * FROM notifications
           WHERE user_id = ? OR user_id IS NULL
           ORDER BY created_at DESC LIMIT 6`,
          [userId]
        )
      ]);

    const categoryRows = await query(
      `SELECT category, COUNT(*) AS total FROM events GROUP BY category ORDER BY total DESC LIMIT 8`
    );

    res.json({
      totals: {
        users: users.total,
        clubs: clubs.total,
        events: events.total,
        registrations: registrations.total,
        attendance: attendance.total,
        certificates: certificates.total
      },
      recentEvents,
      notifications,
      categories: categoryRows
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { stats };
