import { useEffect } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet.heat";

function HeatLayer({ complaints }) {
  const map = useMap();

  useEffect(() => {
    if (!map || !complaints) return;

    const points = complaints
      .filter(c => c.latitude && c.longitude)
      .map(c => [
        Number(c.latitude),
        Number(c.longitude),
        1
      ]);

    if (points.length === 0) return;

    const heatLayer = L.heatLayer(points, {
      radius: 25,
      blur: 15
    });

    heatLayer.addTo(map);

    return () => {
      map.removeLayer(heatLayer);
    };
  }, [complaints, map]);

  return null;
}

export default HeatLayer;