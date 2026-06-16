const { pool, query } = require('../config/db');
const { createNotification } = require('./notificationController');

async function list(req, res, next) {
  try {
    const { status, category, q } = req.query;
    const params = [];
    const filters = [];
    if (status) {
      filters.push('e.status = ?');
      params.push(status);
    }
    if (category) {
      filters.push('e.category = ?');
      params.push(category);
    }
    if (q) {
      filters.push('(e.title LIKE ? OR e.venue LIKE ? OR c.name LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
    const events = await query(
      `SELECT e.*, c.name AS club_name,
              u.name AS created_by_name,
              COUNT(DISTINCT er.id) AS registration_count,
              SUM(er.status = 'approved') AS approved_count,
              (e.max_participants - COALESCE(SUM(er.status = 'approved'), 0)) AS seats_left
       FROM events e
       JOIN clubs c ON c.id = e.club_id
       LEFT JOIN users u ON u.id = e.created_by
       LEFT JOIN event_registrations er ON er.event_id = e.id
       ${where}
       GROUP BY e.id
       ORDER BY e.event_date ASC, e.start_time ASC`,
      params
    );
    res.json(events);
  } catch (error) {
    next(error);
  }
}

async function create(req, res, next) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const {
      club_id,
      title,
      description,
      venue,
      category,
      event_date,
      start_time,
      end_time,
      max_participants,
      organizer_name,
      organizer_email
    } = req.body;
    const bannerUrl = req.file ? `/uploads/events/${req.file.filename}` : null;
    const [result] = await conn.execute(
      `INSERT INTO events
       (club_id, created_by, title, description, venue, category, event_date, start_time, end_time,
        max_participants, banner_url, organizer_name, organizer_email, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        club_id,
        req.user.id,
        title,
        description,
        venue,
        category,
        event_date,
        start_time,
        end_time,
        max_participants,
        bannerUrl,
        organizer_name,
        organizer_email
      ]
    );
    await conn.execute(
      `INSERT INTO event_approvals (event_id, requested_by, status)
       VALUES (?, ?, 'pending')`,
      [result.insertId, req.user.id]
    );
    await conn.commit();
    res.status(201).json({ id: result.insertId, message: 'Event created and sent for approval' });
  } catch (error) {
    await conn.rollback();
    next(error);
  } finally {
    conn.release();
  }
}

async function update(req, res, next) {
  try {
    const fields = ['club_id', 'title', 'description', 'venue', 'category', 'event_date', 'start_time', 'end_time', 'max_participants', 'organizer_name', 'organizer_email', 'status'];
    const values = fields.map((field) => req.body[field] ?? null);
    const bannerUrl = req.file ? `/uploads/events/${req.file.filename}` : req.body.banner_url || null;
    await query(
      `UPDATE events SET
       club_id = COALESCE(?, club_id),
       title = COALESCE(?, title),
       description = COALESCE(?, description),
       venue = COALESCE(?, venue),
       category = COALESCE(?, category),
       event_date = COALESCE(?, event_date),
       start_time = COALESCE(?, start_time),
       end_time = COALESCE(?, end_time),
       max_participants = COALESCE(?, max_participants),
       organizer_name = COALESCE(?, organizer_name),
       organizer_email = COALESCE(?, organizer_email),
       status = COALESCE(?, status),
       banner_url = COALESCE(?, banner_url)
       WHERE id = ?`,
      [...values, bannerUrl, req.params.id]
    );
    res.json({ message: 'Event updated' });
  } catch (error) {
    next(error);
  }
}

async function remove(req, res, next) {
  try {
    await query('DELETE FROM events WHERE id = ?', [req.params.id]);
    res.json({ message: 'Event deleted' });
  } catch (error) {
    next(error);
  }
}

async function approve(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const { status, remarks } = req.body;
    await conn.beginTransaction();
    await conn.execute('UPDATE events SET status = ? WHERE id = ?', [status, req.params.id]);
    await conn.execute(
      `UPDATE event_approvals
       SET status = ?, remarks = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP
       WHERE event_id = ?`,
      [status, remarks || null, req.user.id, req.params.id]
    );
    const [[event]] = await conn.execute('SELECT created_by, title FROM events WHERE id = ?', [req.params.id]);
    if (event?.created_by) {
      await conn.execute(
        `INSERT INTO notifications (user_id, title, message, type, created_by)
         VALUES (?, ?, ?, ?, ?)`,
        [event.created_by, 'Event approval updated', `${event.title} is now ${status}.`, status === 'approved' ? 'success' : 'warning', req.user.id]
      );
    }
    await conn.commit();
    res.json({ message: `Event ${status}` });
  } catch (error) {
    await conn.rollback();
    next(error);
  } finally {
    conn.release();
  }
}

async function register(req, res, next) {
  try {
    const [seat] = await query(
      `SELECT e.max_participants,
              COALESCE(SUM(er.status = 'approved'), 0) AS approved_count
       FROM events e
       LEFT JOIN event_registrations er ON er.event_id = e.id
       WHERE e.id = ? AND e.status = 'approved'
       GROUP BY e.id`,
      [req.params.id]
    );
    if (!seat) return res.status(404).json({ message: 'Approved event not found' });
    const initialStatus = seat.approved_count < seat.max_participants ? 'approved' : 'pending';
    await query(
      `INSERT INTO event_registrations (event_id, user_id, status)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE status = IF(status = 'cancelled', VALUES(status), status)`,
      [req.params.id, req.user.id, initialStatus]
    );
    await createNotification({
      userId: req.user.id,
      title: 'Event registration recorded',
      message: `Your registration is ${initialStatus}.`,
      type: initialStatus === 'approved' ? 'success' : 'info',
      createdBy: req.user.id
    });
    res.status(201).json({ message: `Registration ${initialStatus}` });
  } catch (error) {
    next(error);
  }
}

async function registrations(req, res, next) {
  try {
    const rows = await query(
      `SELECT er.*, u.name, u.email, u.department, u.year, e.title AS event_title
       FROM event_registrations er
       JOIN users u ON u.id = er.user_id
       JOIN events e ON e.id = er.event_id
       WHERE (? = 'all' OR er.event_id = ?)
       ORDER BY er.registered_at DESC`,
      [req.params.id || 'all', req.params.id || 'all']
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
}

async function myRegistrations(req, res, next) {
  try {
    const rows = await query(
      `SELECT er.id AS registration_id,
              er.status AS registration_status,
              er.registered_at,
              e.id AS event_id,
              e.title,
              e.description,
              e.venue,
              e.category,
              e.event_date,
              e.start_time,
              e.end_time,
              e.max_participants,
              e.status AS event_status,
              c.id AS club_id,
              c.name AS club_name,
              a.id AS attendance_id,
              a.status AS attendance_status,
              a.method AS attendance_method,
              a.marked_at,
              cert.id AS certificate_id,
              cert.certificate_code,
              cert.pdf_url,
              cert.verification_url,
              cert.issued_at
       FROM event_registrations er
       JOIN events e ON e.id = er.event_id
       JOIN clubs c ON c.id = e.club_id
       LEFT JOIN attendance a ON a.event_id = e.id AND a.user_id = er.user_id
       LEFT JOIN certificates cert ON cert.event_id = e.id AND cert.user_id = er.user_id
       WHERE er.user_id = ?
       ORDER BY e.event_date ASC, e.start_time ASC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
}

async function updateRegistration(req, res, next) {
  try {
    const { status } = req.body;
    await query('UPDATE event_registrations SET status = ?, approved_by = ? WHERE id = ?', [
      status,
      req.user.id,
      req.params.registrationId
    ]);
    res.json({ message: 'Registration updated' });
  } catch (error) {
    next(error);
  }
}

module.exports = { list, create, update, remove, approve, register, registrations, myRegistrations, updateRegistration };
