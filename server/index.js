import 'dotenv/config';
import express from 'express';
import cors from 'cors';

// Import Routers
import shipmentsRouter from './src/routes/shipments.js';
import driversRouter from './src/routes/drivers.js';
import vehiclesRouter from './src/routes/vehicles.js';
import routesRouter from './src/routes/routes.js';
import dashboardRouter from './src/routes/dashboard.js';
import trackRouter from './src/routes/track.js'; // Import the new router

const app = express();
const port = 4000;

app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Main "health check" route
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is healthy' });
});

// Use the routers for their respective paths
app.use('/api/shipments', shipmentsRouter);
app.use('/api/drivers', driversRouter);
app.use('/api/vehicles', vehiclesRouter);
app.use('/api/routes', routesRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/track', trackRouter); // Use the new public tracking router

app.listen(port, () => {
  console.log(`🚀 Server is running at http://localhost:${port}`);
});

