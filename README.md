# Safety Management System Backend

A comprehensive Node.js backend application for managing safety operations, incidents, permits, and compliance across construction and industrial sites.

## Features

- **Multi-tenant Architecture**: Support for multiple organizations with separate data isolation
- **Role-Based Access Control**: Admin, Supervisor, Safety Officer, and Worker roles
- **JWT Authentication**: Secure token-based authentication
- **Comprehensive Database**: 25 interconnected MySQL tables covering all aspects of safety management
- **RESTful APIs**: Complete set of endpoints for all operations
- **File Upload**: Support for document uploads and attachments
- **CORS Enabled**: Ready for frontend integration
- **Hot Reload**: Development mode with nodemon for easy development

## Technology Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: MySQL 8.0+
- **Authentication**: JWT (jsonwebtoken)
- **Password Hashing**: bcryptjs
- **File Upload**: Multer
- **Environment Management**: dotenv

## Prerequisites

- Node.js 14+ installed
- MySQL 8.0+ running locally
- npm or yarn package manager
- MySQL credentials: 
  - User: `root`
  - Password: `Rajesh@123`

## Installation

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Create/verify `.env` file with:
   ```
   DB_HOST=localhost
   DB_USER=root
   DB_PASSWORD=Rajesh@123
   DB_NAME=safety_management
   JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
   PORT=3000
   ```

3. **Start the server**:
   ```bash
   npm run dev
   ```

The server will automatically:
- Create the MySQL database if it doesn't exist
- Create all required tables with proper relationships
- Create a default admin user (username: `admin`, password: `admin123`)

## Database Tables

### Organization
- `tenants` - Organization/company information
- `sites` - Work sites/locations
- `zones` - Areas within sites
- `contractors` - External contractor companies

### Users & Roles
- `users` - System users with roles and permissions
- `roles` - Role definitions (admin, supervisor, safety_officer, worker)
- `supervisors` - Site supervisors
- `safety_officers` - Safety personnel with certifications

### Workforce
- `workers` - Worker information and details
- `worker_docs` - Worker documents (certifications, licenses, etc.)
- `inductions` - Induction programs for workers
- `induction_results` - Results and scores from inductions

### Operations
- `attendance_logs` - Daily check-in/check-out records with geo-location
- `geo_fences` - Geofence zones for attendance tracking
- `permits` - Work permits with approval workflows
- `permit_steps` - Permit process steps
- `permit_approvals` - Approval history for permits

### Safety & Compliance
- `toolbox_talks` - Safety talks/briefings
- `talk_attendance` - Worker attendance at toolbox talks
- `checklists` - Safety inspection checklists
- `checklist_runs` - Individual checklist inspections
- `checklist_findings` - Findings from checklist inspections

### Incidents & Actions
- `incidents` - Safety incidents reported
- `near_misses` - Near-miss events
- `severity_levels` - Incident severity classifications
- `attachments` - File attachments for incidents and other entities
- `corrective_actions` - Corrective actions assigned
- `action_verifications` - Verification of completed actions

### Reporting & Logging
- `daily_progress` - Daily site progress summaries
- `equipment_logs` - Equipment status and maintenance logs
- `audit_logs` - System audit trail of all user actions

## API Endpoints

### Authentication
- `POST /auth/login` - Login and get JWT token

### Workers
- `POST /workers` - Create new worker

### Attendance
- `POST /attendance/check-in` - Record worker check-in with location

### Inductions
- `POST /inductions/start` - Start new induction program
- `POST /inductions/:id/submit` - Submit induction results

### Permits
- `POST /permits` - Create work permit
- `POST /permits/:id/approve` - Approve permit
- `POST /permits/:id/close` - Close completed permit

### Incidents
- `POST /incidents` - Report incident

### Corrective Actions
- `POST /actions/assign` - Assign corrective action
- `POST /actions/:id/verify` - Verify completed action

### Checklists
- `POST /checklists/run` - Start checklist inspection

### Dashboards & Reports
- `GET /dashboards/compliance` - Get compliance metrics
- `POST /progress/daily` - Record daily progress
- `GET /reports/safety` - Generate safety report

### Files
- `POST /files/upload` - Upload file attachment

## Usage Examples

### Login
```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'
```

Response:
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": 1,
    "username": "admin",
    "email": "admin@safety.com"
  }
}
```

### Create Worker
```bash
curl -X POST http://localhost:3000/workers \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "first_name":"John",
    "last_name":"Doe",
    "email":"john@example.com",
    "phone":"9876543210",
    "site_id":1
  }'
```

### Check-In Worker
```bash
curl -X POST http://localhost:3000/attendance/check-in \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "worker_id":1,
    "site_id":1,
    "location_lat":28.6139,
    "location_lng":77.2090
  }'
```

### Report Incident
```bash
curl -X POST http://localhost:3000/incidents \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "title":"Worker Injury",
    "description":"Minor cut on left hand",
    "site_id":1,
    "severity_level_id":2,
    "incident_date":"2026-03-18T10:30:00"
  }'
```

## Development

### Start development server with hot-reload
```bash
npm run dev
```

### Start production server
```bash
npm start
```

## Project Structure

```
Backend/
├── server.js              # Main application file
├── package.json           # Dependencies and scripts
├── .env                   # Environment variables
├── .github/
│   └── copilot-instructions.md  # Project setup instructions
├── uploads/               # File upload directory
└── README.md             # This file
```

## Authentication

All protected endpoints require a JWT token in the Authorization header:

```
Authorization: Bearer <your_jwt_token>
```

Tokens are valid for 24 hours.

## Security Features

- Password hashing with bcryptjs
- SQL injection prevention via parameterized queries
- CORS configuration for safe cross-origin requests
- Input validation
- Role-based access control
- Audit logging of all user actions

## Error Handling

The API returns appropriate HTTP status codes:
- `200`: Success
- `201`: Created
- `400`: Bad request
- `401`: Unauthorized
- `403`: Forbidden
- `500`: Server error

## Default Credentials

After first run, access the system with:
- **Username**: `admin`
- **Password**: `admin123`

⚠️ **Important**: Change these credentials immediately in production!

## Configuration

### Database Connection
Edit `.env` file to configure:
- `DB_HOST`: MySQL server hostname
- `DB_USER`: MySQL username
- `DB_PASSWORD`: MySQL password
- `DB_NAME`: Database name

### JWT Secret
Set a strong `JWT_SECRET` in `.env` for production use.

### Port
Change `PORT` in `.env` to run on a different port (default: 3000)

## Troubleshooting

### Database Connection Failed
- Ensure MySQL is running
- Verify credentials in `.env` match your MySQL setup
- Check if the MySQL user has CREATE DATABASE privilege

### Port Already in Use
```bash
# Kill all node processes
Get-Process node | Stop-Process -Force

# Or use a different port
PORT=3001 npm run dev
```

### File Upload Issues
- Ensure `uploads/` directory exists (created automatically)
- Check write permissions on the uploads directory
- Verify file size limits if needed

## License

ISC

## Support

For issues or questions, please refer to the project documentation or contact your system administrator.