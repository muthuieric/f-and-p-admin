import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';

// We do NOT import Clerk here.
// Authentication is handled in the route files.

// Import Routers
import shipmentsRouter from './src/routes/shipments.js';
import driversRouter from './src/routes/drivers.js';
import vehiclesRouter from './src/routes/vehicles.js';
import routesRouter from './src/routes/routes.js';
import dashboardRouter from './src/routes/dashboard.js';
import trackRouter from './src/routes/track.js';
import locationsRouter from './src/routes/locations.js';
import usersRouter from './src/routes/users.js';
import portalRouter from './src/routes/portal.js'; 
import mpesaRouter from './src/routes/mpesa.js'; // <--- ADD THIS

const app = express();
const port = 4000;

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "*",
  }
});

const ADMIN_ROOM = 'admin_room'; 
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
    socket.join(ADMIN_ROOM);
    console.log(`An admin joined the admin room.`);
  });
  socket.on('driverLocationUpdate', (data) => {
    const { driverId, latitude, longitude, trackingNumber } = data;
    console.log(`RECEIVED location from Driver ${driverId}: ${latitude}, ${longitude}`);
    io.to(ADMIN_ROOM).emit('newLocation', { driverId, latitude, longitude });
    if (trackingNumber) {
        io.to(trackingNumber).emit('newLocation', { latitude, longitude });
    }
  });
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

app.use(cors());
// We do NOT call app.use(ClerkExpressWithAuth()) here.
app.use(express.json({ limit: '5mb' }));

// --- ADD THIS MIDDLEWARE HERE ---
// This allows any route (like mpesa.js) to send messages to the frontend
app.use((req, res, next) => {
  req.io = io;
  next();
});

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
app.use('/api/users', usersRouter);
app.use('/api/portal', portalRouter);
app.use('/api/mpesa', mpesaRouter);

// --- THE FIX IS HERE ---
// Change: Added '0.0.0.0' as the second argument
httpServer.listen(port, '0.0.0.0', () => {
  console.log(`🚀 Server (and Socket.IO) is running on 0.0.0.0:${port}`);
});