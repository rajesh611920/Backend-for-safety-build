# Frontend Implementation Guide

## CORS Status
✅ **CORS is already enabled** on the backend with `app.use(cors())`.
- All origins are allowed to make requests.
- The backend runs on `http://localhost:3001`.

---

## Frontend Setup Options

### Option 1: React + Fetch

#### 1. Create React app
```bash
npx create-react-app safety-frontend
cd safety-frontend
```

#### 2. Create API service (`src/api.js`)
```javascript
const API_URL = 'http://localhost:3001';

export const login = async (username, password) => {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  if (!response.ok) throw new Error('Login failed');
  return response.json();
};

export const getWorkers = async (token) => {
  const response = await fetch(`${API_URL}/workers`, {
    method: 'GET',
    headers: { 'Authorization': `Bearer ${token}` }
  });
  if (!response.ok) throw new Error('Fetch failed');
  return response.json();
};

export const createWorker = async (token, data) => {
  const response = await fetch(`${API_URL}/workers`, {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify(data)
  });
  if (!response.ok) throw new Error('Create failed');
  return response.json();
};
```

#### 3. Create login component (`src/components/Login.js`)
```javascript
import React, { useState } from 'react';
import { login } from '../api';

function Login({ onLoginSuccess }) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const response = await login(username, password);
      localStorage.setItem('token', response.token);
      onLoginSuccess(response.token);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div style={{ maxWidth: '400px', margin: '50px auto' }}>
      <h2>Safety Management Login</h2>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      <form onSubmit={handleSubmit}>
        <input type="text" placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} />
        <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button type="submit">Login</button>
      </form>
    </div>
  );
}

export default Login;
```

#### 4. Create workers component (`src/components/Workers.js`)
```javascript
import React, { useState, useEffect } from 'react';
import { getWorkers, createWorker } from '../api';

function Workers({ token }) {
  const [workers, setWorkers] = useState([]);
  const [newWorker, setNewWorker] = useState({ first_name: '', last_name: '', email: '' });

  useEffect(() => {
    fetchWorkers();
  }, [token]);

  const fetchWorkers = async () => {
    try {
      const data = await getWorkers(token);
      setWorkers(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddWorker = async () => {
    try {
      await createWorker(token, newWorker);
      setNewWorker({ first_name: '', last_name: '', email: '' });
      fetchWorkers();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div>
      <h2>Workers</h2>
      <div>
        <input placeholder="First Name" value={newWorker.first_name} onChange={(e) => setNewWorker({ ...newWorker, first_name: e.target.value })} />
        <input placeholder="Last Name" value={newWorker.last_name} onChange={(e) => setNewWorker({ ...newWorker, last_name: e.target.value })} />
        <input placeholder="Email" value={newWorker.email} onChange={(e) => setNewWorker({ ...newWorker, email: e.target.value })} />
        <button onClick={handleAddWorker}>Add Worker</button>
      </div>
      <h3>Worker List</h3>
      <ul>
        {workers.map((w) => (
          <li key={w.id}>{w.first_name} {w.last_name} ({w.email})</li>
        ))}
      </ul>
    </div>
  );
}

export default Workers;
```

#### 5. Update `src/App.js`
```javascript
import React, { useState } from 'react';
import Login from './components/Login';
import Workers from './components/Workers';

function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || null);

  if (!token) {
    return <Login onLoginSuccess={(t) => { setToken(t); }} />;
  }

  return (
    <div>
      <button onClick={() => { localStorage.removeItem('token'); setToken(null); }}>Logout</button>
      <Workers token={token} />
    </div>
  );
}

export default App;
```

#### 6. Start React app
```bash
npm start
```

---

### Option 2: HTML + Vanilla JavaScript

#### 1. Create `frontend/index.html`
```html
<!DOCTYPE html>
<html>
<head>
  <title>Safety Management</title>
  <style>
    body { font-family: Arial; margin: 20px; }
    input, button { padding: 8px; margin: 5px; }
    .container { max-width: 600px; }
  </style>
</head>
<body>
  <div class="container">
    <div id="login-form" style="display:block">
      <h2>Login</h2>
      <input type="text" id="username" placeholder="admin" value="admin" />
      <input type="password" id="password" placeholder="admin123" value="admin123" />
      <button onclick="handleLogin()">Login</button>
    </div>

    <div id="dashboard" style="display:none">
      <button onclick="logout()">Logout</button>
      <h2>Workers</h2>
      <input type="text" id="firstName" placeholder="First Name" />
      <input type="text" id="lastName" placeholder="Last Name" />
      <input type="email" id="email" placeholder="Email" />
      <button onclick="addWorker()">Add Worker</button>
      <ul id="workers-list"></ul>
    </div>
  </div>

  <script>
    const API_URL = 'http://localhost:3001';
    let token = localStorage.getItem('token');

    if (token) {
      showDashboard();
      fetchWorkers();
    }

    async function handleLogin() {
      const username = document.getElementById('username').value;
      const password = document.getElementById('password').value;

      try {
        const response = await fetch(`${API_URL}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        });
        const data = await response.json();
        token = data.token;
        localStorage.setItem('token', token);
        showDashboard();
        fetchWorkers();
      } catch (err) {
        alert('Login failed: ' + err.message);
      }
    }

    async function fetchWorkers() {
      try {
        const response = await fetch(`${API_URL}/workers`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const workers = await response.json();
        const list = document.getElementById('workers-list');
        list.innerHTML = workers.map(w => `<li>${w.first_name} ${w.last_name} (${w.email})</li>`).join('');
      } catch (err) {
        console.error(err);
      }
    }

    async function addWorker() {
      const first_name = document.getElementById('firstName').value;
      const last_name = document.getElementById('lastName').value;
      const email = document.getElementById('email').value;

      try {
        await fetch(`${API_URL}/workers`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ first_name, last_name, email })
        });
        document.getElementById('firstName').value = '';
        document.getElementById('lastName').value = '';
        document.getElementById('email').value = '';
        fetchWorkers();
      } catch (err) {
        alert('Failed: ' + err.message);
      }
    }

    function showDashboard() {
      document.getElementById('login-form').style.display = 'none';
      document.getElementById('dashboard').style.display = 'block';
    }

    function logout() {
      localStorage.removeItem('token');
      token = null;
      document.getElementById('login-form').style.display = 'block';
      document.getElementById('dashboard').style.display = 'none';
    }
  </script>
</body>
</html>
```

#### 2. Run with Python
```bash
cd frontend
python -m http.server 3000
```

Then open `http://localhost:3000/index.html`

---

## API Call Examples

### Login
```javascript
fetch('http://localhost:3001/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' })
})
.then(r => r.json())
.then(data => console.log('Token:', data.token));
```

### Get Workers (with Bearer token)
```javascript
fetch('http://localhost:3001/workers', {
  headers: { 'Authorization': 'Bearer <token>' }
})
.then(r => r.json())
.then(data => console.log('Workers:', data));
```

### Create Incident
```javascript
fetch('http://localhost:3001/incidents', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer <token>'
  },
  body: JSON.stringify({
    title: 'Safety incident',
    description: 'Minor injury',
    site_id: 1,
    severity_level_id: 2,
    incident_date: new Date().toISOString()
  })
})
.then(r => r.json())
.then(data => console.log('Incident:', data));
```

---

## Troubleshooting

1. **CORS error**: Make sure backend is running with `npm run dev`
2. **401 Unauthorized**: Token is missing or invalid; login first
3. **Network error**: Check backend is accessible at `http://localhost:3001`

---

## Next Steps
- Choose React or Vanilla JS approach
- Copy code into your project
- Start backend + frontend
- Login with admin/admin123
- Test all endpoints
