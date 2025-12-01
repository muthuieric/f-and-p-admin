"use client";

import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import { io } from 'socket.io-client';
import L from 'leaflet';
import "leaflet/dist/leaflet.css";

const SERVER_URL = process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || "http://localhost:4000";

const driverIcon = L.divIcon({
  html: `
    <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="filter: drop-shadow(0px 2px 2px rgba(0,0,0,0.3)); background: white; border-radius: 50%;">
      <path d="M5 18H3c-.6 0-1-.4-1-1V7c0-.6.4-1 1-1h10c.6 0 1 .4 1 1v11"/>
      <path d="M14 9h4l4 4v4c0 .6-.4 1-1 1h-1"/>
      <path d="M18 18h-3.3c-.5-1-1.4-1.7-2.7-1.7s-2.2.7-2.7 1.7H3"/>
      <circle cx="7" cy="18" r="2"/>
      <circle cx="17" cy="18" r="2"/>
    </svg>
  `,
  className: 'driver-icon-marker',
  iconSize: [36, 36],
  iconAnchor: [18, 18],
  popupAnchor: [0, -18]
});

export default function LiveMap() {
  const nairobiPosition: [number, number] = [-1.286389, 36.817223];
  const [driverLocations, setDriverLocations] = useState<Record<string, {lat: number, lng: number}[]>>({});

  useEffect(() => {
    const socket = io(SERVER_URL);
    
    socket.on('connect', () => {
      console.log('Map connected to Socket');
      socket.emit('joinAdminRoom');
    });

    socket.on('newLocation', (data: { driverId: string; latitude: number; longitude: number }) => {
      setDriverLocations(prev => {
        const history = prev[data.driverId] || [];
        // Keep last 20 points for trail
        const newHistory = [...history, { lat: data.latitude, lng: data.longitude }].slice(-20);
        return { ...prev, [data.driverId]: newHistory };
      });
    });

    return () => { socket.disconnect(); };
  }, []);

  return (
    // FIX: Added 'z-0 relative' to ensure map stays BEHIND sidebar and dropdowns
    <MapContainer 
      center={nairobiPosition} 
      zoom={12} 
      className="h-full w-full rounded-xl z-0 relative outline-none"
      style={{ height: '100%', width: '100%' }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      
      {Object.entries(driverLocations).map(([id, locs]) => {
        if (!locs.length) return null;
        const current = locs[locs.length - 1];
        const path = locs.map(l => [l.lat, l.lng] as [number, number]);

        return (
          <React.Fragment key={id}>
            <Marker position={[current.lat, current.lng]} icon={driverIcon}>
              <Popup>Driver ID: {id.slice(0, 6)}</Popup>
            </Marker>
            <Polyline positions={path} pathOptions={{ color: '#2563eb', weight: 3 }} />
          </React.Fragment>
        );
      })}
    </MapContainer>
  );
}