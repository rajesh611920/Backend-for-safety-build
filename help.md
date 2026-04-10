# Safety Management Backend - Usage and API Testing Guide

## 1. Environment & Startup
1. Ensure MySQL is running (e.g., service name `MYSQL80`).
2. Confirm `.env` contains correct MySQL credentials:
   - DB_HOST=localhost
   - DB_USER=root
   - DB_PASSWORD=Rajesh@123
   - DB_NAME=safety_management
   - JWT_SECRET=...
   - PORT=3001
3. Install dependencies:
   - `npm install`
4. Start server:
   - `npm run dev`
   - or `node server.js`

## 2. Health check
- `GET http://localhost:3001/api-docs` returns 200 and loads Swagger UI.

## 3. Authentication
- `POST /auth/login`
- Body:
```json
{ "username": "admin", "password": "admin123" }
```
- Response contains `token`.

## 4. HTTP clients
- Swagger: `/api-docs` in browser.
- cURL example (login):
```bash
curl -X POST http://localhost:3001/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'
```
- Node request example:
```bash
node -e "const http=require('http'); const data=JSON.stringify({username:'admin',password:'admin123'}); const options={hostname:'localhost',port:3001,path:'/auth/login',method:'POST',headers:{'Content-Type':'application/json','Content-Length':Buffer.byteLength(data)}}; const req=http.request(options,res=>{let body=''; res.on('data',c=>body+=c); res.on('end',()=>console.log('status',res.statusCode, body));}); req.on('error',e=>console.error(e)); req.write(data); req.end();"
```

## 5. Make authenticated calls
1. Get `token` from login.
2. Set header `Authorization: Bearer <token>`.

## 6. API endpoints implemented

### API keys (new)
- POST `/apikeys` (authenticated with JWT Bearer)
  - body: `{ "name": "script-key", "permissions": ["read","write"] }`
  - response: `{ "id": 1, "apiKey": "<secret>", ... }`

### Workers
- POST `/workers`
- GET `/workers`
- GET `/workers/:id`
- PUT `/workers/:id`
- DELETE `/workers/:id`

### Attendance
- POST `/attendance/check-in`
- GET `/attendance`

### Inductions
- POST `/inductions/start`
- POST `/inductions/:id/submit`

### Permits
- POST `/permits`
- POST `/permits/:id/approve`
- POST `/permits/:id/close`
- GET `/permits`

### Incidents
- POST `/incidents`
- GET `/incidents`

### Corrective actions
- POST `/actions/assign`
- POST `/actions/:id/verify`
- GET `/actions`

### Checklist
- POST `/checklists/run`
- GET `/checklists`

### Dashboard + Reports
- GET `/dashboards/compliance`
- POST `/progress/daily`
- GET `/reports/safety?start_date=YYYY-MM-DD&end_date=YYYY-MM-DD`

### Files
- POST `/files/upload` (multipart/form-data: `file` + `entity_type` + `entity_id`)
- GET `/files`

## 7. Common troubleshooting
1. If `ECONNREFUSED` at startup:
   - Verify MySQL is active.
   - Run: `Get-Service MYSQL80` and `& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p"Rajesh@123" -e "SELECT 1;"`
2. If port conflict 3001:
   - `netstat -ano | findstr :3001`
   - `Stop-Process -Id <pid> -Force`
3. If login fails: ensure payload JSON is valid and `Content-Type` is set.

## 8. Optional quick test script (PowerShell)
```powershell
$login = Invoke-WebRequest -Uri 'http://localhost:3001/auth/login' -Method POST -ContentType 'application/json' -Body '{"username":"admin","password":"admin123"}' -UseBasicParsing
$token = (ConvertFrom-Json $login.Content).token
Invoke-WebRequest -Uri 'http://localhost:3001/workers' -Headers @{ Authorization = "Bearer $token" } -UseBasicParsing
```

---

This help file contains the full API surface for the Safety Management backend; you can execute in Swagger with a token. 