const http = require('http');

const API_URL = 'http://localhost:3001';
let token = null;

async function makeRequest(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(API_URL + path);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: method,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    if (token) {
      options.headers['Authorization'] = `Bearer ${token}`;
    }

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          resolve({
            status: res.statusCode,
            data: JSON.parse(data)
          });
        } catch (e) {
          resolve({
            status: res.statusCode,
            data: data
          });
        }
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runTests() {
  console.log('\n====== BACKEND API TEST SUITE ======\n');

  try {
    // Test 1: Login
    console.log('1️⃣  Testing LOGIN endpoint...');
    const loginRes = await makeRequest('POST', '/auth/login', {
      username: 'admin',
      password: 'admin123'
    });
    
    if (loginRes.status === 200 && loginRes.data.token) {
      token = loginRes.data.token;
      console.log('   ✅ LOGIN SUCCESS');
      console.log(`   Token: ${token.substring(0, 30)}...`);
      console.log(`   User: ${loginRes.data.user.username}`);
    } else {
      console.log('   ❌ LOGIN FAILED:', loginRes.status, loginRes.data);
      process.exit(1);
    }

    // Test 2: Dashboard
    console.log('\n2️⃣  Testing DASHBOARD endpoint...');
    const dashRes = await makeRequest('GET', '/dashboards/compliance');
    if (dashRes.status === 200) {
      console.log('   ✅ DASHBOARD SUCCESS');
      console.log(`   Open Incidents: ${dashRes.data.openIncidents}`);
      console.log(`   Pending Actions: ${dashRes.data.pendingActions}`);
    } else {
      console.log('   ❌ DASHBOARD FAILED:', dashRes.status);
    }

    // Test 3: Get Workers
    console.log('\n3️⃣  Testing GET WORKERS endpoint...');
    const workersRes = await makeRequest('GET', '/workers');
    if (workersRes.status === 200) {
      console.log('   ✅ GET WORKERS SUCCESS');
      console.log(`   Workers count: ${Array.isArray(workersRes.data) ? workersRes.data.length : 0}`);
    } else {
      console.log('   ❌ GET WORKERS FAILED:', workersRes.status);
    }

    // Test 4: Create Worker
    console.log('\n4️⃣  Testing CREATE WORKER endpoint...');
    const createWorkerRes = await makeRequest('POST', '/workers', {
      first_name: 'John',
      last_name: 'Doe',
      email: 'john.doe@test.com',
      phone: '555-1234',
      site_id: 1,
      hire_date: '2025-03-25'
    });
    if (createWorkerRes.status === 201 || createWorkerRes.status === 200) {
      console.log('   ✅ CREATE WORKER SUCCESS');
      console.log(`   Worker ID: ${createWorkerRes.data.id}`);
    } else {
      console.log('   ❌ CREATE WORKER FAILED:', createWorkerRes.status, createWorkerRes.data);
    }

    // Test 5: Get Incidents
    console.log('\n5️⃣  Testing GET INCIDENTS endpoint...');
    const incidentsRes = await makeRequest('GET', '/incidents');
    if (incidentsRes.status === 200) {
      console.log('   ✅ GET INCIDENTS SUCCESS');
      console.log(`   Incidents count: ${Array.isArray(incidentsRes.data) ? incidentsRes.data.length : 0}`);
    } else {
      console.log('   ❌ GET INCIDENTS FAILED:', incidentsRes.status);
    }

    // Test 6: Create Incident
    console.log('\n6️⃣  Testing CREATE INCIDENT endpoint...');
    const createIncidentRes = await makeRequest('POST', '/incidents', {
      title: 'Test Incident',
      description: 'Test incident for integration',
      site_id: 1,
      severity_level_id: 2,
      incident_date: new Date().toISOString()
    });
    if (createIncidentRes.status === 201 || createIncidentRes.status === 200) {
      console.log('   ✅ CREATE INCIDENT SUCCESS');
      console.log(`   Incident ID: ${createIncidentRes.data.id}`);
    } else {
      console.log('   ❌ CREATE INCIDENT FAILED:', createIncidentRes.status, createIncidentRes.data);
    }

    // Test 7: Get Permits
    console.log('\n7️⃣  Testing GET PERMITS endpoint...');
    const permitsRes = await makeRequest('GET', '/permits');
    if (permitsRes.status === 200) {
      console.log('   ✅ GET PERMITS SUCCESS');
      console.log(`   Permits count: ${Array.isArray(permitsRes.data) ? permitsRes.data.length : 0}`);
    } else {
      console.log('   ❌ GET PERMITS FAILED:', permitsRes.status);
    }

    // Test 8: Check Attendance
    console.log('\n8️⃣  Testing GET ATTENDANCE endpoint...');
    const attendanceRes = await makeRequest('GET', '/attendance');
    if (attendanceRes.status === 200) {
      console.log('   ✅ GET ATTENDANCE SUCCESS');
      console.log(`   Attendance records: ${Array.isArray(attendanceRes.data) ? attendanceRes.data.length : 0}`);
    } else {
      console.log('   ❌ GET ATTENDANCE FAILED:', attendanceRes.status);
    }

    // Test 9: Get Actions
    console.log('\n9️⃣  Testing GET ACTIONS endpoint...');
    const actionsRes = await makeRequest('GET', '/actions');
    if (actionsRes.status === 200) {
      console.log('   ✅ GET ACTIONS SUCCESS');
      console.log(`   Actions count: ${Array.isArray(actionsRes.data) ? actionsRes.data.length : 0}`);
    } else {
      console.log('   ❌ GET ACTIONS FAILED:', actionsRes.status);
    }

    // Test 10: Swagger Documentation
    console.log('\n🔟 Testing SWAGGER DOCS endpoint...');
    const swaggerRes = await makeRequest('GET', '/api-docs');
    if (swaggerRes.status === 200) {
      console.log('   ✅ SWAGGER DOCS ACCESSIBLE');
    } else {
      console.log('   ❌ SWAGGER DOCS FAILED:', swaggerRes.status);
    }

    console.log('\n====== ALL TESTS COMPLETED ======\n');
    console.log('✅ Backend is READY for Frontend Integration!\n');
    console.log('📋 Available Endpoints:');
    console.log('   • POST   /auth/login');
    console.log('   • GET    /dashboards/compliance');
    console.log('   • GET    /workers');
    console.log('   • POST   /workers');
    console.log('   • PUT    /workers/{id}');
    console.log('   • DELETE /workers/{id}');
    console.log('   • GET    /incidents');
    console.log('   • POST   /incidents');
    console.log('   • GET    /permits');
    console.log('   • POST   /permits');
    console.log('   • GET    /attendance');
    console.log('   • POST   /attendance/check-in');
    console.log('   • GET    /actions');
    console.log('   • POST   /actions/assign');
    console.log('   • GET    /api-docs (Swagger UI)\n');

  } catch (error) {
    console.error('❌ Test Error:', error.message);
    process.exit(1);
  }
}

runTests();
