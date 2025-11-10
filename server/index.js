import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';

// Import Routers
import shipmentsRouter from './src/routes/shipments.js';
import driversRouter from './src/routes/drivers.js';
import vehiclesRouter from './src/routes/vehicles.js';
import routesRouter from './src/routes/routes.js';
import dashboardRouter from './src/routes/dashboard.js';
import trackRouter from './src/routes/track.js';
import locationsRouter from './src/routes/locations.js';

const app = express();
const port = 4000;

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "*",
  }
});

const ADMIN_ROOM = 'admin_room'; // Define a room for all admins

io.on('connection', (socket) => {
  console.log('A user connected with socket ID:', socket.id);

  socket.on('joinDriverRoom', (driverId) => {
    socket.join(driverId);
    console.log(`Driver ${driverId} joined their room.`);
  });

  socket.on('joinShipmentRoom', (trackingNumber) => {
    socket.join(trackingNumber);
    console.log(`Customer joined room for ${trackingNumber}.`);
  });

  // --- NEW: Admin joins their room ---
  socket.on('joinAdminRoom', () => {
    socket.join(ADMIN_ROOM);
    console.log(`An admin joined the admin room.`);
  });

  // --- THIS IS THE UPDATED PART ---
  socket.on('driverLocationUpdate', (data) => {
    const { driverId, latitude, longitude, trackingNumber } = data;
    
    console.log(`RECEIVED location from Driver ${driverId}: ${latitude}, ${longitude}`);
    
    // Broadcast this location to the admin room
    io.to(ADMIN_ROOM).emit('newLocation', { driverId, latitude, longitude });

    // Also broadcast to the specific customer (if they are watching)
    if (trackingNumber) {
        io.to(trackingNumber).emit('newLocation', { latitude, longitude });
    }
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});
// -------------------------

app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is healthy' });
});

app.use('/api/shipments', shipmentsRouter);
app.use('/api/drivers', driversRouter);
app.use('/api/vehicles', vehiclesRouter);
app.use('/api/routes', routesRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/track', trackRouter);
app.use('/api/locations', locationsRouter);

httpServer.listen(port, () => {
  console.log(`🚀 Server (and Socket.IO) is running at http://localhost:${port}`);
});