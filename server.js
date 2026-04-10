const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Swagger setup
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Safety Management API',
      version: '1.0.0',
      description: 'API documentation for the Safety Management backend',
    },
    servers: [
      {
        url: `http://localhost:${PORT}`,
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    security: [
      {
        bearerAuth: [],
      },
    ],
  },
  apis: ['./server.js'],
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Database connection
let db;

async function initializeDatabase() {
  try {
    // First connect without specifying database to create it if needed
    const tempDb = await mysql.createConnection({
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      multipleStatements: true
    });

    // Create database if it doesn't exist
    await tempDb.execute('CREATE DATABASE IF NOT EXISTS safety_management');
    await tempDb.end();

    // Now connect to the specific database
    db = await mysql.createConnection({
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      multipleStatements: true
    });

    console.log('Connected to MySQL database');

    // Create tables
    await createTables();

    // Create default admin user
    await createDefaultAdmin();

  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      console.error('Database connection failed: Connection refused. Please ensure your database server is running and the connection details in the .env file are correct.');
    } else {
      console.error('Database connection failed:', error);
    }
    process.exit(1);
  }
}

// Create all required tables
async function createTables() {
  const tables = [
    `CREATE TABLE IF NOT EXISTS tenants (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`,

    `CREATE TABLE IF NOT EXISTS sites (
      id INT AUTO_INCREMENT PRIMARY KEY,
      tenant_id INT,
      name VARCHAR(255) NOT NULL,
      location VARCHAR(255),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (tenant_id) REFERENCES tenants(id)
    )`,

    `CREATE TABLE IF NOT EXISTS zones (
      id INT AUTO_INCREMENT PRIMARY KEY,
      site_id INT,
      name VARCHAR(255) NOT NULL,
      description TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (site_id) REFERENCES sites(id)
    )`,

    `CREATE TABLE IF NOT EXISTS contractors (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      contact_info TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`,

    `CREATE TABLE IF NOT EXISTS roles (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL UNIQUE,
      permissions JSON,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`,

    `CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(100) NOT NULL UNIQUE,
      email VARCHAR(255) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      role_id INT,
      tenant_id INT,
      is_active BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (role_id) REFERENCES roles(id),
      FOREIGN KEY (tenant_id) REFERENCES tenants(id)
    )`,

    `CREATE TABLE IF NOT EXISTS supervisors (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT,
      site_id INT,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (site_id) REFERENCES sites(id)
    )`,

    `CREATE TABLE IF NOT EXISTS safety_officers (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT,
      site_id INT,
      certifications TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (site_id) REFERENCES sites(id)
    )`,

    `CREATE TABLE IF NOT EXISTS workers (
      id INT AUTO_INCREMENT PRIMARY KEY,
      first_name VARCHAR(100) NOT NULL,
      last_name VARCHAR(100) NOT NULL,
      email VARCHAR(255),
      phone VARCHAR(20),
      contractor_id INT,
      site_id INT,
      hire_date DATE,
      is_active BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (contractor_id) REFERENCES contractors(id),
      FOREIGN KEY (site_id) REFERENCES sites(id)
    )`,

    `CREATE TABLE IF NOT EXISTS worker_docs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      worker_id INT,
      doc_type VARCHAR(100),
      doc_path VARCHAR(500),
      expiry_date DATE,
      uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (worker_id) REFERENCES workers(id)
    )`,

    `CREATE TABLE IF NOT EXISTS inductions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      description TEXT,
      site_id INT,
      created_by INT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (site_id) REFERENCES sites(id),
      FOREIGN KEY (created_by) REFERENCES users(id)
    )`,

    `CREATE TABLE IF NOT EXISTS induction_results (
      id INT AUTO_INCREMENT PRIMARY KEY,
      induction_id INT,
      worker_id INT,
      score DECIMAL(5,2),
      passed BOOLEAN,
      completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (induction_id) REFERENCES inductions(id),
      FOREIGN KEY (worker_id) REFERENCES workers(id)
    )`,

    `CREATE TABLE IF NOT EXISTS attendance_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      worker_id INT,
      site_id INT,
      check_in_time TIMESTAMP,
      check_out_time TIMESTAMP,
      location_lat DECIMAL(10,8),
      location_lng DECIMAL(11,8),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (worker_id) REFERENCES workers(id),
      FOREIGN KEY (site_id) REFERENCES sites(id)
    )`,

    `CREATE TABLE IF NOT EXISTS geo_fences (
      id INT AUTO_INCREMENT PRIMARY KEY,
      site_id INT,
      name VARCHAR(255),
      coordinates JSON,
      radius INT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (site_id) REFERENCES sites(id)
    )`,

    `CREATE TABLE IF NOT EXISTS permits (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      description TEXT,
      site_id INT,
      zone_id INT,
      requested_by INT,
      approved_by INT,
      status ENUM('pending', 'approved', 'rejected', 'closed') DEFAULT 'pending',
      start_date DATETIME,
      end_date DATETIME,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (site_id) REFERENCES sites(id),
      FOREIGN KEY (zone_id) REFERENCES zones(id),
      FOREIGN KEY (requested_by) REFERENCES users(id),
      FOREIGN KEY (approved_by) REFERENCES users(id)
    )`,

    `CREATE TABLE IF NOT EXISTS permit_steps (
      id INT AUTO_INCREMENT PRIMARY KEY,
      permit_id INT,
      step_name VARCHAR(255),
      step_order INT,
      is_completed BOOLEAN DEFAULT FALSE,
      completed_at TIMESTAMP NULL,
      FOREIGN KEY (permit_id) REFERENCES permits(id)
    )`,

    `CREATE TABLE IF NOT EXISTS permit_approvals (
      id INT AUTO_INCREMENT PRIMARY KEY,
      permit_id INT,
      approved_by INT,
      approval_level VARCHAR(100),
      comments TEXT,
      approved_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (permit_id) REFERENCES permits(id),
      FOREIGN KEY (approved_by) REFERENCES users(id)
    )`,

    `CREATE TABLE IF NOT EXISTS toolbox_talks (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      content TEXT,
      site_id INT,
      conducted_by INT,
      scheduled_date DATETIME,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (site_id) REFERENCES sites(id),
      FOREIGN KEY (conducted_by) REFERENCES users(id)
    )`,

    `CREATE TABLE IF NOT EXISTS talk_attendance (
      id INT AUTO_INCREMENT PRIMARY KEY,
      toolbox_talk_id INT,
      worker_id INT,
      attended BOOLEAN DEFAULT FALSE,
      attended_at TIMESTAMP NULL,
      FOREIGN KEY (toolbox_talk_id) REFERENCES toolbox_talks(id),
      FOREIGN KEY (worker_id) REFERENCES workers(id)
    )`,

    `CREATE TABLE IF NOT EXISTS checklists (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      description TEXT,
      site_id INT,
      created_by INT,
      template JSON,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (site_id) REFERENCES sites(id),
      FOREIGN KEY (created_by) REFERENCES users(id)
    )`,

    `CREATE TABLE IF NOT EXISTS checklist_runs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      checklist_id INT,
      conducted_by INT,
      site_id INT,
      zone_id INT,
      completed_at TIMESTAMP NULL,
      status ENUM('in_progress', 'completed', 'cancelled') DEFAULT 'in_progress',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (checklist_id) REFERENCES checklists(id),
      FOREIGN KEY (conducted_by) REFERENCES users(id),
      FOREIGN KEY (site_id) REFERENCES sites(id),
      FOREIGN KEY (zone_id) REFERENCES zones(id)
    )`,

    `CREATE TABLE IF NOT EXISTS checklist_findings (
      id INT AUTO_INCREMENT PRIMARY KEY,
      checklist_run_id INT,
      item_name VARCHAR(255),
      finding TEXT,
      severity ENUM('low', 'medium', 'high', 'critical'),
      status ENUM('open', 'resolved', 'closed'),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (checklist_run_id) REFERENCES checklist_runs(id)
    )`,

    `CREATE TABLE IF NOT EXISTS severity_levels (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      description TEXT,
      color VARCHAR(20),
      priority INT
    )`,

    `CREATE TABLE IF NOT EXISTS incidents (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      description TEXT,
      site_id INT,
      zone_id INT,
      reported_by INT,
      severity_level_id INT,
      incident_date DATETIME,
      status ENUM('open', 'investigating', 'resolved', 'closed') DEFAULT 'open',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (site_id) REFERENCES sites(id),
      FOREIGN KEY (zone_id) REFERENCES zones(id),
      FOREIGN KEY (reported_by) REFERENCES users(id),
      FOREIGN KEY (severity_level_id) REFERENCES severity_levels(id)
    )`,

    `CREATE TABLE IF NOT EXISTS near_misses (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      description TEXT,
      site_id INT,
      zone_id INT,
      reported_by INT,
      severity_level_id INT,
      incident_date DATETIME,
      status ENUM('open', 'investigating', 'resolved', 'closed') DEFAULT 'open',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (site_id) REFERENCES sites(id),
      FOREIGN KEY (zone_id) REFERENCES zones(id),
      FOREIGN KEY (reported_by) REFERENCES users(id),
      FOREIGN KEY (severity_level_id) REFERENCES severity_levels(id)
    )`,

    `CREATE TABLE IF NOT EXISTS attachments (
      id INT AUTO_INCREMENT PRIMARY KEY,
      entity_type VARCHAR(50),
      entity_id INT,
      file_name VARCHAR(255),
      file_path VARCHAR(500),
      file_type VARCHAR(100),
      uploaded_by INT,
      uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (uploaded_by) REFERENCES users(id)
    )`,

    `CREATE TABLE IF NOT EXISTS corrective_actions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      incident_id INT NULL,
      near_miss_id INT NULL,
      checklist_finding_id INT NULL,
      title VARCHAR(255) NOT NULL,
      description TEXT,
      assigned_to INT,
      due_date DATE,
      status ENUM('open', 'in_progress', 'completed', 'overdue') DEFAULT 'open',
      created_by INT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (incident_id) REFERENCES incidents(id),
      FOREIGN KEY (near_miss_id) REFERENCES near_misses(id),
      FOREIGN KEY (checklist_finding_id) REFERENCES checklist_findings(id),
      FOREIGN KEY (assigned_to) REFERENCES users(id),
      FOREIGN KEY (created_by) REFERENCES users(id)
    )`,

    `CREATE TABLE IF NOT EXISTS action_verifications (
      id INT AUTO_INCREMENT PRIMARY KEY,
      corrective_action_id INT,
      verified_by INT,
      verification_notes TEXT,
      verified_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (corrective_action_id) REFERENCES corrective_actions(id),
      FOREIGN KEY (verified_by) REFERENCES users(id)
    )`,

    `CREATE TABLE IF NOT EXISTS daily_progress (
      id INT AUTO_INCREMENT PRIMARY KEY,
      site_id INT,
      date DATE NOT NULL,
      progress_summary TEXT,
      safety_incidents INT DEFAULT 0,
      workers_present INT DEFAULT 0,
      created_by INT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (site_id) REFERENCES sites(id),
      FOREIGN KEY (created_by) REFERENCES users(id)
    )`,

    `CREATE TABLE IF NOT EXISTS equipment_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      equipment_name VARCHAR(255) NOT NULL,
      site_id INT,
      zone_id INT,
      status ENUM('operational', 'maintenance', 'out_of_service'),
      last_inspection DATE,
      next_inspection DATE,
      notes TEXT,
      logged_by INT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (site_id) REFERENCES sites(id),
      FOREIGN KEY (zone_id) REFERENCES zones(id),
      FOREIGN KEY (logged_by) REFERENCES users(id)
    )`,

    `CREATE TABLE IF NOT EXISTS audit_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT,
      action VARCHAR(255),
      entity_type VARCHAR(50),
      entity_id INT,
      old_values JSON,
      new_values JSON,
      ip_address VARCHAR(45),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )`,

    `CREATE TABLE IF NOT EXISTS api_keys (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      key_value VARCHAR(255) NOT NULL UNIQUE,
      user_id INT,
      permissions JSON,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      last_used_at DATETIME NULL,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )`
  ];

  for (const table of tables) {
    await db.execute(table);
  }

  console.log('All tables created successfully');
}

// Create default admin user and roles
async function createDefaultAdmin() {
  try {
    // Create default roles
    const roles = [
      { name: 'admin', permissions: JSON.stringify(['read', 'write', 'delete', 'admin']) },
      { name: 'supervisor', permissions: JSON.stringify(['read', 'write']) },
      { name: 'safety_officer', permissions: JSON.stringify(['read', 'write', 'safety']) },
      { name: 'worker', permissions: JSON.stringify(['read']) }
    ];

    for (const role of roles) {
      await db.execute('INSERT IGNORE INTO roles (name, permissions) VALUES (?, ?)', [role.name, role.permissions]);
    }

    // Create default admin user
    const hashedPassword = await bcrypt.hash('admin123', 10);
    await db.execute('INSERT IGNORE INTO users (username, email, password_hash, role_id) VALUES (?, ?, ?, (SELECT id FROM roles WHERE name = ?))',
      ['admin', 'admin@safety.com', hashedPassword, 'admin']);

    console.log('Default admin user created: username: admin, password: admin123');
  } catch (error) {
    console.error('Error creating default admin:', error);
  }
}

// Authentication middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ error: 'Access token required' });

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    req.user = user;
    next();
  });
};

// File upload configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});

const upload = multer({ storage });

// Routes

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Authenticate user and receive a JWT token
 *     tags:
 *       - Authentication
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - username
 *               - password
 *             properties:
 *               username:
 *                 type: string
 *               password:
 *                 type: string
 *     responses:
 *       200:
 *         description: Authentication successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 token:
 *                   type: string
 *                 user:
 *                   type: object
 *       401:
 *         description: Invalid credentials
 */
// Auth routes
app.post('/auth/login', async (req, res) => {
  try {
    console.log('Login attempt received:', req.body);
    const { username, password } = req.body;

    const [users] = await db.execute('SELECT * FROM users WHERE username = ?', [username]);
    console.log('Users found:', users.length);
    if (users.length === 0) return res.status(401).json({ error: 'Invalid credentials' });

    const user = users[0];
    const validPassword = await bcrypt.compare(password, user.password_hash);
    console.log('Password valid:', validPassword);
    if (!validPassword) return res.status(401).json({ error: 'Invalid credentials' });

    const token = jwt.sign({ id: user.id, username: user.username }, process.env.JWT_SECRET, { expiresIn: '24h' });
    res.json({ token, user: { id: user.id, username: user.username, email: user.email } });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /workers:
 *   post:
 *     summary: Create a new worker record
 *     tags:
 *       - Workers
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - first_name
 *               - last_name
 *             properties:
 *               first_name:
 *                 type: string
 *               last_name:
 *                 type: string
 *               email:
 *                 type: string
 *               phone:
 *                 type: string
 *               contractor_id:
 *                 type: integer
 *               site_id:
 *                 type: integer
 *               hire_date:
 *                 type: string
 *                 format: date
 *     responses:
 *       201:
 *         description: Worker created successfully
 *       401:
 *         description: Unauthorized
 */
// Worker routes
app.post('/workers', authenticateToken, async (req, res) => {
  try {
    const { first_name, last_name, email, phone, contractor_id, site_id, hire_date } = req.body;
    const [result] = await db.execute(
      'INSERT INTO workers (first_name, last_name, email, phone, contractor_id, site_id, hire_date) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [first_name, last_name, email, phone, contractor_id, site_id, hire_date]
    );
    res.status(201).json({ id: result.insertId, message: 'Worker created successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /attendance/check-in:
 *   post:
 *     summary: Record worker check-in with location
 *     tags:
 *       - Attendance
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - worker_id
 *               - site_id
 *             properties:
 *               worker_id:
 *                 type: integer
 *               site_id:
 *                 type: integer
 *               location_lat:
 *                 type: number
 *               location_lng:
 *                 type: number
 *     responses:
 *       201:
 *         description: Check-in recorded successfully
 *       401:
 *         description: Unauthorized
 */
// Attendance routes
app.post('/attendance/check-in', authenticateToken, async (req, res) => {
  try {
    const { worker_id, site_id, location_lat, location_lng } = req.body;
    const [result] = await db.execute(
      'INSERT INTO attendance_logs (worker_id, site_id, check_in_time, location_lat, location_lng) VALUES (?, ?, NOW(), ?, ?)',
      [worker_id, site_id, location_lat, location_lng]
    );
    res.status(201).json({ id: result.insertId, message: 'Check-in recorded successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Induction routes
/**
 * @swagger
 * /inductions/start:
 *   post:
 *     summary: Start a new induction program
 *     tags:
 *       - Inductions
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - site_id
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               site_id:
 *                 type: integer
 *     responses:
 *       201:
 *         description: Induction created successfully
 */
app.post('/inductions/start', authenticateToken, async (req, res) => {
  try {
    const { title, description, site_id } = req.body;
    const [result] = await db.execute(
      'INSERT INTO inductions (title, description, site_id, created_by) VALUES (?, ?, ?, ?)',
      [title, description, site_id, req.user.id]
    );
    res.status(201).json({ id: result.insertId, message: 'Induction created successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /inductions/{id}/submit:
 *   post:
 *     summary: Submit induction result for a worker
 *     tags:
 *       - Inductions
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - worker_id
 *             properties:
 *               worker_id:
 *                 type: integer
 *               score:
 *                 type: number
 *                 format: float
 *               passed:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: Induction result submitted
 */
app.post('/inductions/:id/submit', authenticateToken, async (req, res) => {
  try {
    const { worker_id, score, passed } = req.body;
    const [result] = await db.execute(
      'INSERT INTO induction_results (induction_id, worker_id, score, passed, completed_at) VALUES (?, ?, ?, ?, NOW())',
      [req.params.id, worker_id, score, passed]
    );
    res.status(201).json({ id: result.insertId, message: 'Induction result submitted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Permit routes
/**
 * @swagger
 * /permits:
 *   post:
 *     summary: Create a new permit
 *     tags:
 *       - Permits
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - site_id
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               site_id:
 *                 type: integer
 *               zone_id:
 *                 type: integer
 *               start_date:
 *                 type: string
 *                 format: date-time
 *               end_date:
 *                 type: string
 *                 format: date-time
 *     responses:
 *       201:
 *         description: Permit created
 *   get:
 *     summary: Get all permits
 *     tags:
 *       - Permits
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of permits
 */
app.post('/permits', authenticateToken, async (req, res) => {
  try {
    const { title, description, site_id, zone_id, start_date, end_date } = req.body;
    const [result] = await db.execute(
      'INSERT INTO permits (title, description, site_id, zone_id, requested_by, start_date, end_date) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [title, description, site_id, zone_id, req.user.id, start_date, end_date]
    );
    res.status(201).json({ id: result.insertId, message: 'Permit created successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /permits/{id}/approve:
 *   post:
 *     summary: Approve a permit
 *     tags:
 *       - Permits
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               comments:
 *                 type: string
 *     responses:
 *       200:
 *         description: Permit approved
 */
app.post('/permits/:id/approve', authenticateToken, async (req, res) => {
  try {
    const { comments } = req.body;
    await db.execute('UPDATE permits SET status = ?, approved_by = ? WHERE id = ?', ['approved', req.user.id, req.params.id]);
    await db.execute(
      'INSERT INTO permit_approvals (permit_id, approved_by, approval_level, comments) VALUES (?, ?, ?, ?)',
      [req.params.id, req.user.id, 'final', comments]
    );
    res.json({ message: 'Permit approved successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /permits/{id}/close:
 *   post:
 *     summary: Close a permit
 *     tags:
 *       - Permits
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Permit closed
 */
app.post('/permits/:id/close', authenticateToken, async (req, res) => {
  try {
    await db.execute('UPDATE permits SET status = ? WHERE id = ?', ['closed', req.params.id]);
    res.json({ message: 'Permit closed successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Incident routes
/**
 * @swagger
 * /incidents:
 *   post:
 *     summary: Report a new incident
 *     tags:
 *       - Incidents
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - site_id
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               site_id:
 *                 type: integer
 *               zone_id:
 *                 type: integer
 *               severity_level_id:
 *                 type: integer
 *               incident_date:
 *                 type: string
 *                 format: date-time
 *     responses:
 *       201:
 *         description: Incident reported
 *   get:
 *     summary: Get all incidents
 *     tags:
 *       - Incidents
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of incidents
 */
app.post('/incidents', authenticateToken, async (req, res) => {
  try {
    const { title, description, site_id, zone_id, severity_level_id, incident_date } = req.body;
    const [result] = await db.execute(
      'INSERT INTO incidents (title, description, site_id, zone_id, reported_by, severity_level_id, incident_date) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [title, description, site_id, zone_id, req.user.id, severity_level_id, incident_date]
    );
    res.status(201).json({ id: result.insertId, message: 'Incident reported successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Corrective action routes
/**
 * @swagger
 * /actions/assign:
 *   post:
 *     summary: Assign a corrective action
 *     tags:
 *       - Actions
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - assigned_to
 *             properties:
 *               incident_id:
 *                 type: integer
 *               near_miss_id:
 *                 type: integer
 *               checklist_finding_id:
 *                 type: integer
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               assigned_to:
 *                 type: integer
 *               due_date:
 *                 type: string
 *                 format: date
 *     responses:
 *       201:
 *         description: Action assigned
 *   get:
 *     summary: Get all corrective actions
 *     tags:
 *       - Actions
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of actions
 */
app.post('/actions/assign', authenticateToken, async (req, res) => {
  try {
    const { incident_id, near_miss_id, checklist_finding_id, title, description, assigned_to, due_date } = req.body;
    const [result] = await db.execute(
      'INSERT INTO corrective_actions (incident_id, near_miss_id, checklist_finding_id, title, description, assigned_to, due_date, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [incident_id, near_miss_id, checklist_finding_id, title, description, assigned_to, due_date, req.user.id]
    );
    res.status(201).json({ id: result.insertId, message: 'Corrective action assigned successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /actions/{id}/verify:
 *   post:
 *     summary: Verify a corrective action
 *     tags:
 *       - Actions
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               verification_notes:
 *                 type: string
 *     responses:
 *       200:
 *         description: Action verified
 */
app.post('/actions/:id/verify', authenticateToken, async (req, res) => {
  try {
    const { verification_notes } = req.body;
    await db.execute(
      'INSERT INTO action_verifications (corrective_action_id, verified_by, verification_notes) VALUES (?, ?, ?)',
      [req.params.id, req.user.id, verification_notes]
    );
    await db.execute('UPDATE corrective_actions SET status = ? WHERE id = ?', ['completed', req.params.id]);
    res.json({ message: 'Corrective action verified successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Checklist routes
/**
 * @swagger
 * /checklists/run:
 *   post:
 *     summary: Run a checklist
 *     tags:
 *       - Checklists
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - checklist_id
 *               - site_id
 *             properties:
 *               checklist_id:
 *                 type: integer
 *               site_id:
 *                 type: integer
 *               zone_id:
 *                 type: integer
 *     responses:
 *       201:
 *         description: Checklist run started
 *   get:
 *     summary: Get all checklists
 *     tags:
 *       - Checklists
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of checklists
 */
app.post('/checklists/run', authenticateToken, async (req, res) => {
  try {
    const { checklist_id, site_id, zone_id } = req.body;
    const [result] = await db.execute(
      'INSERT INTO checklist_runs (checklist_id, conducted_by, site_id, zone_id) VALUES (?, ?, ?, ?)',
      [checklist_id, req.user.id, site_id, zone_id]
    );
    res.status(201).json({ id: result.insertId, message: 'Checklist run started successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Dashboard routes
/**
 * @swagger
 * /dashboards/compliance:
 *   get:
 *     summary: Get compliance dashboard summary
 *     tags:
 *       - Dashboard
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Compliance metrics
 *         schema:
 *           type: object
 *           properties:
 *             openIncidents:
 *               type: integer
 *             openNearMisses:
 *               type: integer
 *             pendingActions:
 *               type: integer
 */
app.get('/dashboards/compliance', authenticateToken, async (req, res) => {
  try {
    const [incidents] = await db.execute('SELECT COUNT(*) as count FROM incidents WHERE status != ?', ['closed']);
    const [nearMisses] = await db.execute('SELECT COUNT(*) as count FROM near_misses WHERE status != ?', ['closed']);
    const [actions] = await db.execute('SELECT COUNT(*) as count FROM corrective_actions WHERE status != ?', ['completed']);

    res.json({
      openIncidents: incidents[0].count,
      openNearMisses: nearMisses[0].count,
      pendingActions: actions[0].count
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Progress routes
/**
 * @swagger
 * /progress/daily:
 *   post:
 *     summary: Record daily progress
 *     tags:
 *       - Progress
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - site_id
 *               - date
 *             properties:
 *               site_id:
 *                 type: integer
 *               date:
 *                 type: string
 *                 format: date
 *               progress_summary:
 *                 type: string
 *               safety_incidents:
 *                 type: integer
 *               workers_present:
 *                 type: integer
 *     responses:
 *       201:
 *         description: Daily progress recorded
 */
app.post('/progress/daily', authenticateToken, async (req, res) => {
  try {
    const { site_id, date, progress_summary, safety_incidents, workers_present } = req.body;
    const [result] = await db.execute(
      'INSERT INTO daily_progress (site_id, date, progress_summary, safety_incidents, workers_present, created_by) VALUES (?, ?, ?, ?, ?, ?)',
      [site_id, date, progress_summary, safety_incidents, workers_present, req.user.id]
    );
    res.status(201).json({ id: result.insertId, message: 'Daily progress recorded successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Reports routes
/**
 * @swagger
 * /reports/safety:
 *   get:
 *     summary: Get safety reports for date range
 *     tags:
 *       - Reports
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: start_date
 *         required: true
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: end_date
 *         required: true
 *         schema:
 *           type: string
 *           format: date
 *     responses:
 *       200:
 *         description: Safety report data
 */
app.get('/reports/safety', authenticateToken, async (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    const [incidents] = await db.execute(
      'SELECT * FROM incidents WHERE incident_date BETWEEN ? AND ?',
      [start_date, end_date]
    );
    const [nearMisses] = await db.execute(
      'SELECT * FROM near_misses WHERE incident_date BETWEEN ? AND ?',
      [start_date, end_date]
    );

    res.json({ incidents, nearMisses });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// File upload route
/**
 * @swagger
 * /files/upload:
 *   post:
 *     summary: Upload a file
 *     tags:
 *       - Files
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - file
 *               - entity_type
 *               - entity_id
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *               entity_type:
 *                 type: string
 *               entity_id:
 *                 type: integer
 *     responses:
 *       201:
 *         description: File uploaded
 *   get:
 *     summary: Get all uploaded files
 *     tags:
 *       - Files
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of files
 */
app.post('/files/upload', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const { entity_type, entity_id } = req.body;
    const [result] = await db.execute(
      'INSERT INTO attachments (entity_type, entity_id, file_name, file_path, file_type, uploaded_by) VALUES (?, ?, ?, ?, ?, ?)',
      [entity_type, entity_id, req.file.originalname, req.file.path, req.file.mimetype, req.user.id]
    );

    res.status(201).json({ id: result.insertId, message: 'File uploaded successfully', filePath: req.file.path });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Extended API endpoints for list/read/update/delete

/**
 * @swagger
 * /workers/{id}:
 *   put:
 *     summary: Update a worker
 *     tags:
 *       - Workers
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               first_name:
 *                 type: string
 *               last_name:
 *                 type: string
 *               email:
 *                 type: string
 *               phone:
 *                 type: string
 *               contractor_id:
 *                 type: integer
 *               site_id:
 *                 type: integer
 *               hire_date:
 *                 type: string
 *                 format: date
 *     responses:
 *       200:
 *         description: Worker updated
 *   delete:
 *     summary: Delete a worker
 *     tags:
 *       - Workers
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Worker deleted
 */
app.put('/workers/:id', authenticateToken, async (req, res) => {
  try {
    const { first_name, last_name, email, phone, contractor_id, site_id, hire_date } = req.body;
    await db.execute(
      'UPDATE workers SET first_name = ?, last_name = ?, email = ?, phone = ?, contractor_id = ?, site_id = ?, hire_date = ? WHERE id = ?',
      [first_name, last_name, email, phone, contractor_id, site_id, hire_date, req.params.id]
    );
    res.json({ message: 'Worker updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/workers/:id', authenticateToken, async (req, res) => {
  try {
    await db.execute('DELETE FROM workers WHERE id = ?', [req.params.id]);
    res.json({ message: 'Worker deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /attendance:
 *   get:
 *     summary: Get all attendance logs
 *     tags:
 *       - Attendance
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of attendance logs
 */
app.get('/attendance', authenticateToken, async (req, res) => {
  try {
    const [logs] = await db.execute('SELECT * FROM attendance_logs');
    res.json(logs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /permits:
 *   get:
 *     summary: Get all permits
 *     tags:
 *       - Permits
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of permits
 */
app.get('/permits', authenticateToken, async (req, res) => {
  try {
    const [permits] = await db.execute('SELECT * FROM permits');
    res.json(permits);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /incidents:
 *   get:
 *     summary: Get all incidents
 *     tags:
 *       - Incidents
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of incidents
 */
app.get('/incidents', authenticateToken, async (req, res) => {
  try {
    const [incidents] = await db.execute('SELECT * FROM incidents');
    res.json(incidents);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /actions:
 *   get:
 *     summary: Get all corrective actions
 *     tags:
 *       - Actions
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of actions
 */
app.get('/actions', authenticateToken, async (req, res) => {
  try {
    const [actions] = await db.execute('SELECT * FROM corrective_actions');
    res.json(actions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /checklists:
 *   get:
 *     summary: Get all checklists
 *     tags:
 *       - Checklists
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of checklists
 */
app.get('/checklists', authenticateToken, async (req, res) => {
  try {
    const [checklists] = await db.execute('SELECT * FROM checklists');
    res.json(checklists);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /files:
 *   get:
 *     summary: Get all uploaded files
 *     tags:
 *       - Files
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of files
 */
app.get('/files', authenticateToken, async (req, res) => {
  try {
    const [files] = await db.execute('SELECT * FROM attachments');
    res.json(files);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /apikeys:
 *   post:
 *     summary: Create a new API key for the authenticated user
 *     tags:
 *       - ApiKey
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *             properties:
 *               name:
 *                 type: string
 *               permissions:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       201:
 *         description: API key created successfully
 *       400:
 *         description: Bad request
 *       401:
 *         description: Unauthorized
 */
app.post('/apikeys', authenticateToken, async (req, res) => {
  try {
    const { name, permissions } = req.body;
    if (!name) return res.status(400).json({ error: 'API key name required' });

    const apiKey = require('crypto').randomBytes(32).toString('hex');
    const [result] = await db.execute(
      'INSERT INTO api_keys (name, key_value, user_id, permissions, created_at) VALUES (?, ?, ?, ?, NOW())',
      [name, apiKey, req.user.id, JSON.stringify(permissions || ['read'])]
    );

    res.status(201).json({ id: result.insertId, apiKey, name, permissions: permissions || ['read'] });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /workers:
 *   get:
 *     summary: Get all workers
 *     tags:
 *       - Workers
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of workers
 *       401:
 *         description: Unauthorized
 */
app.get('/workers', authenticateToken, async (req, res) => {
  try {
    const [workers] = await db.execute('SELECT * FROM workers');
    res.json(workers);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /workers/{id}:
 *   get:
 *     summary: Get a worker by ID
 *     tags:
 *       - Workers
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Worker found
 *       404:
 *         description: Worker not found
 */
app.get('/workers/:id', authenticateToken, async (req, res) => {
  try {
    const [workers] = await db.execute('SELECT * FROM workers WHERE id = ?', [req.params.id]);
    if (workers.length === 0) return res.status(404).json({ error: 'Worker not found' });
    res.json(workers[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

// Start server
async function startServer() {
  await initializeDatabase();
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();