"use client";

import React, { useState, useEffect } from 'react'; // <-- THIS IS THE FIX
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import { io, Socket } from 'socket.io-client';
import "leaflet/dist/leaflet.css";
import L from 'leaflet';

// We no longer need the 'leaflet-defaulticon-compatibility' packages
// because we are defining our own custom icon.

// --- Socket.IO Connection ---
const SERVER_URL = "http://localhost:4000"; 

// --- NEW: Custom SVG Truck Icon ---
// This is a self-contained SVG, so no external files are needed.
const driverIcon = L.divIcon({
    html: `
        <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="filter: drop-shadow(0px 2px 2px rgba(0,0,0,0.3));">
            <path d="M5 18H3c-.6 0-1-.4-1-1V7c0-.6.4-1 1-1h10c.6 0 1 .4 1 1v11"/>
            <path d="M14 9h4l4 4v4c0 .6-.4 1-1 1h-1"/>
            <path d="M18 18h-3.3c-.5-1-1.4-1.7-2.7-1.7s-2.2.7-2.7 1.7H3"/>
            <circle cx="7" cy="18" r="2"/>
            <circle cx="17" cy="18" r="2"/>
        </svg>
    `,
    className: 'driver-icon', // This removes the default Leaflet icon background
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18]
});
// ---------------------------------

type DriverLocation = {
    latitude: number;
    longitude: number;
};

type DriverLocationsState = {
    [driverId: string]: DriverLocation[];
};

export default function LiveMap() {
    const nairobiPosition: [number, number] = [-1.286389, 36.817223];
    
    const [driverLocations, setDriverLocations] = useState<DriverLocationsState>({});
    const [socket, setSocket] = useState<Socket | null>(null);

    useEffect(() => {
        const newSocket = io(SERVER_URL);
        setSocket(newSocket);

        newSocket.on('connect', () => {
            console.log('Admin Dashboard connected to Socket.IO');
            newSocket.emit('joinAdminRoom');
        });

        newSocket.on('newLocation', (data: { driverId: string; latitude: number; longitude: number; }) => {
            console.log('Received new location for driver:', data.driverId);
            
            setDriverLocations(prevLocations => {
                const newHistory = [...(prevLocations[data.driverId] || [])];
                newHistory.push({
                    latitude: data.latitude,
                    longitude: data.longitude,
                });

                // Keep only the last 20 locations for a clean trail
                if (newHistory.length > 20) {
                    newHistory.shift();
                }

                return {
                    ...prevLocations,
                    [data.driverId]: newHistory,
                };
            });
        });

        return () => {
            newSocket.disconnect();
        };
    }, []);

    return (
        <MapContainer center={nairobiPosition} zoom={12} style={{ height: '100%', width: '100%', borderRadius: '0.5rem' }}>
            <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            
            {Object.keys(driverLocations).map((driverId) => {
                const locationHistory = driverLocations[driverId];
                if (!locationHistory || locationHistory.length === 0) return null;

                const currentLocation = locationHistory[locationHistory.length - 1];
                const trailCoordinates = locationHistory.map(loc => [loc.latitude, loc.longitude] as [number, number]);

                return (
                    <React.Fragment key={driverId}>
                        {/* The Marker for the driver's current position */}
                        <Marker 
                            position={[currentLocation.latitude, currentLocation.longitude]}
                            icon={driverIcon} // Use our new SVG truck icon
                        >
                            <Popup>
                                Driver ID: {driverId.slice(-6).toUpperCase()} <br />
                                Lat: {currentLocation.latitude.toFixed(4)}, Lng: {currentLocation.longitude.toFixed(4)}
                            </Popup>
                        </Marker>

                        {/* The "breadcrumb trail" */}
                        <Polyline 
                            pathOptions={{ color: '#2563eb', weight: 3, opacity: 0.7 }} 
                            positions={trailCoordinates} 
                        />
                    </React.Fragment>
                );
            })}
        </MapContainer>
    );
}