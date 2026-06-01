const express = require('express');
const cors = require('cors');
const path = require('path');

// Initialize Express app
const app = express();
const PORT = 3000;

// Enable CORS for Angular frontend
app.use(cors({
  origin: 'http://localhost:4200',
  credentials: true
}));

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// In-memory data storage (replace with database in production)
let dataStore = [
  {
    id: 1,
    name: 'Sample Item 1',
    description: 'This is a sample item created on server startup',
    createdAt: new Date().toISOString()
  },
  {
    id: 2,
    name: 'Sample Item 2',
    description: 'This is another sample item for demonstration purposes',
    createdAt: new Date().toISOString()
  }
];

let nextId = 3;

// API Routes

// Get status
app.get('/api/status', (req, res) => {
  res.json({
    status: 'Online',
    timestamp: new Date().toISOString(),
    message: 'Server is running successfully'
  });
});

// Get all data items
app.get('/api/data', (req, res) => {
  res.json(dataStore);
});

// Get data item by id
app.get('/api/data/:id', (req, res) => {
  const item = dataStore.find(item => item.id === parseInt(req.params.id));
  if (!item) {
    return res.status(404).json({ error: 'Item not found' });
  }
  res.json(item);
});

// Create new data item
app.post('/api/data', (req, res) => {
  const { name, description } = req.body;

  // Validation
  if (!name || !description) {
    return res.status(400).json({ error: 'Name and description are required' });
  }

  if (typeof name !== 'string' || name.length < 3) {
    return res.status(400).json({ error: 'Name must be at least 3 characters' });
  }

  if (typeof description !== 'string' || description.length < 10) {
    return res.status(400).json({ error: 'Description must be at least 10 characters' });
  }

  const newItem = {
    id: nextId++,
    name,
    description,
    createdAt: new Date().toISOString()
  };

  dataStore.push(newItem);
  res.status(201).json(newItem);
});

// Update data item
app.put('/api/data/:id', (req, res) => {
  const item = dataStore.find(item => item.id === parseInt(req.params.id));
  if (!item) {
    return res.status(404).json({ error: 'Item not found' });
  }

  const { name, description } = req.body;

  // Validation
  if (name && typeof name === 'string' && name.length >= 3) {
    item.name = name;
  } else if (name !== undefined) {
    return res.status(400).json({ error: 'Name must be at least 3 characters' });
  }

  if (description && typeof description === 'string' && description.length >= 10) {
    item.description = description;
  } else if (description !== undefined) {
    return res.status(400).json({ error: 'Description must be at least 10 characters' });
  }

  res.json(item);
});

// Delete data item
app.delete('/api/data/:id', (req, res) => {
  const index = dataStore.findIndex(item => item.id === parseInt(req.params.id));
  if (index === -1) {
    return res.status(404).json({ error: 'Item not found' });
  }

  dataStore.splice(index, 1);
  res.status(204).send();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({ 
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════════════════╗
║           Server is running successfully                      ║
║                                                               ║
║  API Server: http://localhost:${PORT}                        ║
║  Angular App: http://localhost:4200                          ║
║  Health Check: http://localhost:${PORT}/health              ║
║                                                               ║
║  Available API Endpoints:                                    ║
║  - GET    /api/status      - Server status                   ║
║  - GET    /api/data        - Get all items                   ║
║  - GET    /api/data/:id    - Get item by ID                  ║
║  - POST   /api/data        - Create new item                 ║
║  - PUT    /api/data/:id    - Update item                     ║
║  - DELETE /api/data/:id    - Delete item                     ║
║                                                               ║
╚═══════════════════════════════════════════════════════════════╝
  `);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  process.exit(0);
});
