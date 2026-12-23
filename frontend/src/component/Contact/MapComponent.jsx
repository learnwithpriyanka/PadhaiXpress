import React, { useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, CircleMarker } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import icon from "leaflet/dist/images/marker-icon.png";
import iconShadow from "leaflet/dist/images/marker-shadow.png";
import { LocateFixed } from "lucide-react";

// Fix Leaflet default marker icon issue in React / Vite
let DefaultIcon = L.icon({
  iconUrl: icon,
  shadowUrl: iconShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34]
});
L.Marker.prototype.options.icon = DefaultIcon;

const MapComponent = () => {
  const position = [16.4419, 80.6220]; // KL University, Vijayawada
  const mapRef = useRef(null);
  const [myLocation, setMyLocation] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');

  const showMyLocation = () => {
    setLocationError('');
    if (!navigator.geolocation) {
      setLocationError('Is browser me location support nahi hai.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = [pos.coords.latitude, pos.coords.longitude];
        setMyLocation(coords);
        setLocating(false);
        if (mapRef.current) {
          mapRef.current.flyTo(coords, 15, { duration: 1.2 });
        }
      },
      (err) => {
        setLocating(false);
        setLocationError(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission band hai. Browser settings me is site ke liye location Allow karo, phir dobara try karo.'
            : 'Location mil nahi payi. Thodi der baad dobara try karo.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  return (
    <div>
      <div style={{ width: "100%", height: "320px", borderRadius: "16px", overflow: "hidden", position: "relative" }}>
        <MapContainer
          center={position}
          zoom={13}
          style={{ height: "100%", width: "100%", zIndex: 1 }}
          scrollWheelZoom={false}
          dragging={false}
          zoomControl={true}
          touchZoom={false}
          doubleClickZoom={false}
          ref={mapRef}
        >
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
            subdomains="abcd"
            maxZoom={20}
          />
          <Marker position={position}>
            <Popup>PadhaiXpress Support &amp; Campus Hub</Popup>
          </Marker>
          {myLocation && (
            <CircleMarker
              center={myLocation}
              radius={9}
              pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }}
            >
              <Popup>Aap yahan hain</Popup>
            </CircleMarker>
          )}
        </MapContainer>
        <button
          type="button"
          onClick={showMyLocation}
          disabled={locating}
          style={{
            position: 'absolute', right: '12px', bottom: '12px', zIndex: 1000,
            display: 'inline-flex', alignItems: 'center', gap: '6px',
            background: '#ea580c', color: '#fff', border: 'none', borderRadius: '9999px',
            padding: '9px 16px', minHeight: '44px', fontSize: '0.85rem', fontWeight: 700,
            cursor: locating ? 'wait' : 'pointer',
            boxShadow: '0 6px 18px rgba(234,88,12,0.4)'
          }}
        >
          <LocateFixed size={16} />
          {locating ? 'Location dhundh raha hai…' : 'Meri Location'}
        </button>
      </div>
      {locationError && (
        <p style={{ color: '#b91c1c', fontSize: '0.85rem', marginTop: '0.5rem' }}>{locationError}</p>
      )}
    </div>
  );
};

export default MapComponent;
