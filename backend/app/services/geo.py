import math
import httpx
from ..config import OSRM_BASE_URL, OSRM_TIMEOUT_SECONDS, ROAD_ESTIMATE_FACTOR


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Great-circle Haversine distance in kilometers."""
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lng = math.radians(lng2 - lng1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(d_lng / 2) ** 2
    )
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return round(r * c, 3)


def fallback_road_route(waypoints: list[tuple[float, float]]) -> tuple[float, list[list[float]]]:
    """Fallback road distance (Haversine * 1.25) and straight-line polyline."""
    if len(waypoints) < 2:
        return 0.0, [[lat, lng] for lat, lng in waypoints]

    total_haversine = 0.0
    for i in range(len(waypoints) - 1):
        a = waypoints[i]
        b = waypoints[i + 1]
        total_haversine += haversine_km(a[0], a[1], b[0], b[1])

    road_km = round(total_haversine * ROAD_ESTIMATE_FACTOR, 2)
    polyline = [[round(lat, 6), round(lng, 6)] for lat, lng in waypoints]
    return road_km, polyline


async def get_osrm_route(
    waypoints: list[tuple[float, float]],
) -> tuple[float, list[list[float]]]:
    """
    Calls free public OSRM API for real driving distance & GeoJSON polyline.
    Gracefully falls back to Haversine * 1.25 if offline or timed out.
    """
    if len(waypoints) < 2:
        return fallback_road_route(waypoints)

    coords_str = ";".join(f"{lng},{lat}" for lat, lng in waypoints)
    url = f"{OSRM_BASE_URL}/route/v1/driving/{coords_str}?overview=full&geometries=geojson"

    try:
        async with httpx.AsyncClient(timeout=OSRM_TIMEOUT_SECONDS) as client:
            resp = await client.get(url)
            if resp.status_code == 200:
                data = resp.json()
                routes = data.get("routes") or []
                if routes:
                    route = routes[0]
                    distance_km = round(float(route["distance"]) / 1000.0, 2)
                    # GeoJSON coordinates are [lng, lat] -> convert to [lat, lng] for Leaflet
                    geo_coords = route.get("geometry", {}).get("coordinates") or []
                    polyline = [[round(c[1], 6), round(c[0], 6)] for c in geo_coords]
                    if polyline:
                        return distance_km, polyline
    except Exception:
        pass

    return fallback_road_route(waypoints)
