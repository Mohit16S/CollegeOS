const bcrypt = require('bcrypt');
require('dotenv').config();
const { pool } = require('./config/db');

const clubs = [
  ['Innovation Cell', 'A builder community for startups, hackathons, pitch days and product experiments.'],
  ['CodeForge Club', 'Competitive programming, open-source projects, developer workshops and technical mentorship.'],
  ['Robotics Society', 'Robotics, embedded systems, automation, drones and hardware prototyping for real-world challenges.'],
  ['Design Studio', 'UI/UX, product design, branding, creative systems and design critique sessions.'],
  ['Cultural Council', 'Music, dance, theatre, fine arts and campus cultural showcases.'],
  ['Sports Council', 'Inter-college tournaments, fitness events, team selections and sports analytics.'],
  ['Literary Circle', 'Debates, poetry, writing rooms, quizzes, MUN preparation and editorial projects.'],
  ['Eco Warriors', 'Sustainability drives, clean campus projects, climate awareness and green innovation.'],
  ['Data Science Guild', 'Machine learning, analytics, data visualization, research reading groups and Kaggle teams.'],
  ['Cyber Security Cell', 'CTFs, security awareness, ethical hacking labs and secure coding clinics.'],
  ['Photography Club', 'Photo walks, editing labs, exhibition nights and visual storytelling projects.'],
  ['Finance & Consulting Club', 'Case competitions, stock market simulations, consulting drills and finance literacy.'],
  ['NSS Social Impact Club', 'Volunteering, blood donation drives, rural outreach and social responsibility campaigns.'],
  ['Women in Tech Chapter', 'Mentorship, technical talks, leadership circles and inclusive campus initiatives.'],
  ['Gaming & Esports Club', 'Esports leagues, game jams, streaming workshops and tournament operations.']
];

const events = [
  ['Innovation Cell', 'Startup Sprint Demo Day', 'A premium campus showcase for prototypes, founder pitches, mentor reviews and participation certificates.', 'Innovation Auditorium', 'Entrepreneurship', 7, '10:00:00', '13:00:00', 120],
  ['Innovation Cell', 'Founder Fireside: From Idea to MVP', 'A practical founder session on customer discovery, MVP planning, fundraising basics and pitch storytelling.', 'Seminar Hall A', 'Entrepreneurship', 13, '15:00:00', '17:00:00', 90],
  ['Innovation Cell', 'Campus Shark Tank', 'Student founders pitch to faculty, alumni and incubator mentors for feedback and pilot grants.', 'Main Auditorium', 'Entrepreneurship', 26, '11:00:00', '15:00:00', 200],
  ['CodeForge Club', 'CodeStorm 24 Hour Hackathon', 'A full-day hackathon with problem statements from campus operations, AI, sustainability and student life.', 'Computer Center', 'Technology', 10, '09:00:00', '09:00:00', 180],
  ['CodeForge Club', 'DSA Battle Arena', 'A competitive programming contest with live leaderboard, team rankings and certificates.', 'Lab Block 2', 'Technology', 18, '14:00:00', '17:00:00', 150],
  ['CodeForge Club', 'Open Source Night', 'Hands-on contribution sprint for GitHub workflows, issues, pull requests and project maintainership.', 'Digital Lab', 'Technology', 29, '18:00:00', '21:00:00', 80],
  ['Robotics Society', 'RoboRace Arena', 'Line-following and obstacle-navigation robot race with qualifying rounds and final heats.', 'Mechanical Workshop', 'Robotics', 12, '10:00:00', '16:00:00', 100],
  ['Robotics Society', 'Drone Basics Bootcamp', 'Workshop on drone parts, flight safety, controllers, calibration and campus use cases.', 'Open Ground', 'Robotics', 22, '08:30:00', '12:30:00', 70],
  ['Robotics Society', 'IoT Smart Campus Challenge', 'Prototype sensors and dashboards for attendance, energy monitoring and classroom automation.', 'Electronics Lab', 'Robotics', 35, '10:00:00', '14:00:00', 85],
  ['Design Studio', 'Product Design Sprint', 'A rapid UI/UX sprint covering user research, wireframes, prototypes and usability review.', 'Design Lab', 'Design', 9, '11:00:00', '16:00:00', 100],
  ['Design Studio', 'Brand Jam: Campus Edition', 'Students create identity systems, posters and campaign assets for real campus initiatives.', 'Creative Studio', 'Design', 21, '13:00:00', '17:00:00', 90],
  ['Design Studio', 'Portfolio Review Lounge', 'Peer and mentor reviews for design, frontend and creative portfolios.', 'Media Room', 'Design', 31, '15:00:00', '18:00:00', 60],
  ['Cultural Council', 'Neon Nights Cultural Fest', 'An evening of music, dance, theatre, fashion and fine arts performances.', 'Amphitheatre', 'Culture', 15, '17:00:00', '22:00:00', 500],
  ['Cultural Council', 'Battle of Bands', 'Campus bands compete with original sets, crowd voting and jury awards.', 'Open Air Stage', 'Culture', 25, '18:00:00', '21:30:00', 350],
  ['Cultural Council', 'Theatre Improv League', 'Fast-paced improv rounds, scene games and acting challenges.', 'Black Box Theatre', 'Culture', 33, '16:00:00', '19:00:00', 120],
  ['Sports Council', 'Inter Department Football Cup', 'Department teams compete through league rounds, semifinals and finals.', 'Football Ground', 'Sports', 11, '07:00:00', '11:00:00', 220],
  ['Sports Council', 'Campus Fitness Challenge', 'Strength, endurance and agility challenges with individual and team categories.', 'Sports Complex', 'Sports', 20, '06:30:00', '09:30:00', 180],
  ['Sports Council', 'Basketball Night League', 'A floodlight basketball league with live scoring and team standings.', 'Basketball Court', 'Sports', 30, '18:00:00', '22:00:00', 160],
  ['Literary Circle', 'Debate Premier League', 'Structured debate tournament with motions across technology, policy and campus life.', 'Seminar Hall B', 'Literary', 8, '14:00:00', '18:00:00', 120],
  ['Literary Circle', 'Poetry & Spoken Word Evening', 'An intimate performance night for poetry, storytelling and spoken word.', 'Library Courtyard', 'Literary', 19, '17:00:00', '20:00:00', 100],
  ['Literary Circle', 'Quiz Royale', 'General quiz with tech, sports, culture, business and current affairs rounds.', 'Auditorium 2', 'Literary', 28, '15:00:00', '18:00:00', 140],
  ['Eco Warriors', 'Green Campus Drive', 'Tree mapping, waste audit, clean-up drive and sustainability pledge campaign.', 'Central Lawn', 'Sustainability', 6, '07:30:00', '11:30:00', 250],
  ['Eco Warriors', 'Climate Innovation Workshop', 'Brainstorm and prototype solutions for waste, water, energy and transport challenges.', 'Innovation Lab', 'Sustainability', 24, '10:00:00', '15:00:00', 110],
  ['Data Science Guild', 'AI for Campus Analytics', 'Build dashboards and predictive models for participation, attendance and student engagement.', 'AI Lab', 'Data Science', 14, '10:00:00', '16:00:00', 120],
  ['Data Science Guild', 'Kaggle Sprint Weekend', 'Team-based data science challenge with model submissions and leaderboard reviews.', 'Data Lab', 'Data Science', 27, '09:00:00', '18:00:00', 100],
  ['Cyber Security Cell', 'Capture The Flag Night', 'Beginner-friendly CTF with web, crypto, forensics, OSINT and reverse engineering tracks.', 'Cyber Lab', 'Cybersecurity', 16, '18:00:00', '23:00:00', 130],
  ['Cyber Security Cell', 'Secure Coding Clinic', 'Hands-on session on SQL injection, XSS, authentication risks and secure Express APIs.', 'Lab Block 1', 'Cybersecurity', 23, '14:00:00', '17:30:00', 95],
  ['Photography Club', 'Golden Hour Photo Walk', 'Guided photo walk across campus with composition tips and editing review.', 'Campus Gate', 'Photography', 17, '16:30:00', '19:00:00', 80],
  ['Photography Club', 'Visual Stories Exhibition', 'A curated display of campus stories, portraits, events and documentary projects.', 'Art Gallery', 'Photography', 38, '11:00:00', '18:00:00', 220],
  ['Finance & Consulting Club', 'Stock Market Simulation', 'Live trading simulation with portfolio tracking, risk review and leaderboard.', 'Business Lab', 'Finance', 12, '13:00:00', '17:00:00', 110],
  ['Finance & Consulting Club', 'Case Crack Workshop', 'Consulting case practice with frameworks, team drills and mock presentations.', 'Seminar Hall C', 'Consulting', 32, '10:00:00', '14:00:00', 100],
  ['NSS Social Impact Club', 'Blood Donation Camp', 'A coordinated social impact drive with registrations, attendance tracking and donor certificates.', 'Medical Center', 'Social Impact', 5, '09:00:00', '15:00:00', 300],
  ['NSS Social Impact Club', 'Rural Outreach Planning Meet', 'Volunteer orientation and logistics planning for upcoming outreach programs.', 'NSS Room', 'Social Impact', 34, '14:00:00', '16:00:00', 90],
  ['Women in Tech Chapter', 'Women Who Build Summit', 'Talks, mentoring circles and technical demos led by women in technology.', 'Main Auditorium', 'Technology', 36, '10:00:00', '17:00:00', 240],
  ['Women in Tech Chapter', 'Mentor Match Evening', 'Structured mentoring sessions for projects, placements, leadership and confidence building.', 'Conference Hall', 'Mentorship', 42, '16:00:00', '19:00:00', 100],
  ['Gaming & Esports Club', 'Valorant Campus League', 'Team registrations, knockout brackets, live streaming and winner certificates.', 'Esports Room', 'Esports', 18, '17:00:00', '22:00:00', 160],
  ['Gaming & Esports Club', 'Indie Game Jam', 'Build playable game prototypes in teams with design, audio and programming tracks.', 'Digital Studio', 'Esports', 40, '09:00:00', '20:00:00', 120]
];

function organizerEmail(clubName) {
  return `${clubName.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/(^\.|\.$)/g, '')}@college.edu`;
}

async function seed() {
  const passwordHash = await bcrypt.hash('password123', 10);
  await pool.execute(
    `INSERT INTO users (name, email, password_hash, role, department, year)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), role = VALUES(role)`,
    ['Platform Admin', 'admin@college.edu', passwordHash, 'admin', 'Administration', null]
  );
  await pool.execute(
    `INSERT INTO users (name, email, password_hash, role, department, year)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), role = VALUES(role)`,
    ['Demo Student', 'student@college.edu', passwordHash, 'student', 'Computer Science', '3rd Year']
  );

  const [adminRows] = await pool.execute('SELECT id FROM users WHERE email = ?', ['admin@college.edu']);
  const adminId = adminRows[0].id;

  for (const [name, description] of clubs) {
    await pool.execute(
      `INSERT INTO clubs (name, description, status, created_by)
       VALUES (?, ?, 'active', ?)
       ON DUPLICATE KEY UPDATE description = VALUES(description), status = 'active'`,
      [name, description, adminId]
    );
  }

  const [clubRows] = await pool.execute('SELECT id, name FROM clubs');
  const clubIdByName = Object.fromEntries(clubRows.map((club) => [club.name, club.id]));

  for (const event of events) {
    const [clubName, title, description, venue, category, dayOffset, startTime, endTime, maxParticipants] = event;
    const clubId = clubIdByName[clubName];
    if (!clubId) continue;

    const [existingRows] = await pool.execute('SELECT id FROM events WHERE title = ? AND club_id = ?', [title, clubId]);
    if (existingRows.length) {
      await pool.execute(
        `UPDATE events
         SET description = ?, venue = ?, category = ?, event_date = DATE_ADD(CURDATE(), INTERVAL ? DAY),
             start_time = ?, end_time = ?, max_participants = ?, organizer_name = ?, organizer_email = ?,
             status = 'approved'
         WHERE id = ?`,
        [description, venue, category, dayOffset, startTime, endTime, maxParticipants, clubName, organizerEmail(clubName), existingRows[0].id]
      );
      continue;
    }

    await pool.execute(
      `INSERT INTO events
       (club_id, created_by, title, description, venue, category, event_date, start_time, end_time,
        max_participants, organizer_name, organizer_email, status)
       VALUES (?, ?, ?, ?, ?, ?, DATE_ADD(CURDATE(), INTERVAL ? DAY), ?, ?, ?, ?, ?, 'approved')`,
      [clubId, adminId, title, description, venue, category, dayOffset, startTime, endTime, maxParticipants, clubName, organizerEmail(clubName)]
    );
  }

  await pool.execute(
    `INSERT INTO notifications (user_id, title, message, type, created_by)
     VALUES (NULL, ?, ?, 'info', ?)`,
    ['Welcome to SmartCampus', 'The platform is ready with a full catalog of clubs, events, registrations and digital certificates.', adminId]
  );

  console.log(`Seed complete. Added ${clubs.length} clubs and ${events.length} events. Demo password: password123`);
  await pool.end();
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
