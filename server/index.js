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
// import usersRouter from './src/routes/users.js'; // <-- 1. IMPORT NEW ROUTER

const app = express();
const port = 4000;

const httpServer = createServer(app);
// ... (Socket.IO setup is unchanged) ...
const io = new Server(httpServer, {
  cors: {
    origin: "*",
  }
});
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
  socket.on('joinAdminRoom', () => {
    socket.join('admin_room');
    console.log(`An admin joined the admin room.`);
  });
  socket.on('driverLocationUpdate', (data) => {
    const { driverId, latitude, longitude, trackingNumber } = data;
    console.log(`RECEIVED location from Driver ${driverId}: ${latitude}, ${longitude}`);
    io.to('admin_room').emit('newLocation', { driverId, latitude, longitude });
    if (trackingNumber) {
        io.to(trackingNumber).emit('newLocation', { latitude, longitude });
    }
  });
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is healthy' });
});

// Use the routers for their respective paths
app.use('/api/shipments', shipmentsRouter);
app.use('/api/drivers', driversRouter);
app.use('/api/vehicles', vehiclesRouter);
app.use('/api/routes', routesRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/track', trackRouter);
app.use('/api/locations', locationsRouter);
// app.use('/api/users', usersRouter); // <-- 2. USE NEW ROUTER

httpServer.listen(port, () => {
  console.log(`🚀 Server (and Socket.IO) is running at http://localhost:${port}`);
});