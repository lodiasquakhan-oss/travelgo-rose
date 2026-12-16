import { Router, type Request, type Response } from 'express';
import { CONFIG } from '../config.ts';

export const mapsRouter = Router();

const SOLUTION_HEADER = {
  'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
};

function estimateSolarTimezone(lng: number, utcOffsetMinutes?: number): {
  timeZoneId: string;
  timeZoneName: string;
  rawOffsetSeconds: number;
  dstOffsetSeconds: number;
  isDaytime: boolean;
} {
  const offsetSeconds =
    typeof utcOffsetMinutes === 'number' && Number.isFinite(utcOffsetMinutes)
      ? Math.round(utcOffsetMinutes * 60)
      : Math.round(lng / 15) * 3600;

  const hours = offsetSeconds / 3600;
  const sign = hours >= 0 ? '+' : '-';
  const absHours = Math.floor(Math.abs(hours));
  const absMins = Math.round((Math.abs(hours) - absHours) * 60);
  const offsetLabel = `UTC${sign}${String(absHours).padStart(2, '0')}:${String(
    absMins
  ).padStart(2, '0')}`;

  // Construct Etc/GMT zone only when exact whole hour, else UTC offset clock
  const localNow = new Date(Date.now() + offsetSeconds * 1000);
  const localHour = localNow.getUTCHours();

  return {
    timeZoneId: 'UTC',
    timeZoneName: `Local Solar Offset (${offsetLabel})`,
    rawOffsetSeconds: offsetSeconds,
    dstOffsetSeconds: 0,
    isDaytime: localHour >= 6 && localHour < 19,
  };
}

function estimateSeasonalClimate(lat: number): {
  temperatureC: number;
  feelsLikeC: number;
  weatherLabel: string;
  weatherType: string;
  humidityPercent: number;
  windKmh: number;
} {
  const absLat = Math.abs(lat);
  const month = new Date().getUTCMonth(); // 0..11
  const isNorthern = lat >= 0;
  // Seasonal shift in degrees C (-8 winter to +6 summer scaled by latitude)
  const seasonalCos = Math.cos(((month - (isNorthern ? 6 : 0)) / 12) * Math.PI * 2);
  const baseTemp = 29 - absLat * 0.42;
  const seasonalDelta = (absLat / 65) * 11 * seasonalCos;
  const temp = Math.round(baseTemp + seasonalDelta);

  if (temp >= 28) {
    return {
      temperatureC: temp,
      feelsLikeC: temp + 2,
      weatherLabel: 'Warm & Sunny',
      weatherType: 'CLEAR',
      humidityPercent: absLat < 18 ? 68 : 44,
      windKmh: 12,
    };
  }
  if (temp >= 18) {
    return {
      temperatureC: temp,
      feelsLikeC: temp,
      weatherLabel: 'Mild & Pleasant',
      weatherType: 'PARTLY_CLOUDY',
      humidityPercent: 52,
      windKmh: 14,
    };
  }
  if (temp >= 8) {
    return {
      temperatureC: temp,
      feelsLikeC: temp - 2,
      weatherLabel: 'Crisp & Breezy',
      weatherType: 'CLOUDY',
      humidityPercent: 60,
      windKmh: 18,
    };
  }
  return {
    temperatureC: temp,
    feelsLikeC: temp - 4,
    weatherLabel: 'Cold & Brisk',
    weatherType: 'SNOW_OR_CHILL',
    humidityPercent: 58,
    windKmh: 21,
  };
}

mapsRouter.get('/destination-info', async (req: Request, res: Response) => {
  const latRaw = Number(req.query.lat);
  const lngRaw = Number(req.query.lng);
  const passedName =
    typeof req.query.name === 'string' ? req.query.name.trim().slice(0, 120) : '';
  const passedAddress =
    typeof req.query.address === 'string'
      ? req.query.address.trim().slice(0, 200)
      : '';
  const utcOffsetMinRaw =
    req.query.utcOffsetMinutes !== undefined
      ? Number(req.query.utcOffsetMinutes)
      : undefined;

  if (
    !Number.isFinite(latRaw) ||
    !Number.isFinite(lngRaw) ||
    latRaw < -90 ||
    latRaw > 90 ||
    lngRaw < -180 ||
    lngRaw > 180
  ) {
    res.status(400).json({ error: 'Valid lat (-90..90) and lng (-180..180) are required.' });
    return;
  }

  const lat = Number(latRaw.toFixed(5));
  const lng = Number(lngRaw.toFixed(5));
  const apiKey = CONFIG.googleMapsApiKey;

  let name = passedName || `${lat.toFixed(2)}°, ${lng.toFixed(2)}°`;
  let formattedAddress = passedAddress || name;
  let country = '';

  const fallbackTime = estimateSolarTimezone(lng, utcOffsetMinRaw);
  let timeZoneId = fallbackTime.timeZoneId;
  let timeZoneName = fallbackTime.timeZoneName;
  let rawOffsetSeconds = fallbackTime.rawOffsetSeconds;
  let dstOffsetSeconds = fallbackTime.dstOffsetSeconds;
  let timeSource: 'google-timezone' | 'solar-estimate' = 'solar-estimate';

  const fallbackWeather = estimateSeasonalClimate(lat);
  let temperatureC = fallbackWeather.temperatureC;
  let feelsLikeC = fallbackWeather.feelsLikeC;
  let weatherLabel = fallbackWeather.weatherLabel;
  let weatherType = fallbackWeather.weatherType;
  let humidityPercent = fallbackWeather.humidityPercent;
  let windKmh = fallbackWeather.windKmh;
  let isDaytime = fallbackTime.isDaytime;
  let weatherSource: 'google-weather' | 'climate-estimate' = 'climate-estimate';

  if (apiKey) {
    // 1. Time Zone API (server-side to avoid CORS and protect REST requests)
    try {
      const tzUrl = new URL('https://maps.googleapis.com/maps/api/timezone/json');
      tzUrl.searchParams.set('location', `${lat},${lng}`);
      tzUrl.searchParams.set('timestamp', String(Math.floor(Date.now() / 1000)));
      tzUrl.searchParams.set('key', apiKey);
      tzUrl.searchParams.set('solution_id', 'gmp_mcp_codeassist_v1_aistudio');

      const tzRes = await fetch(tzUrl.toString(), { headers: SOLUTION_HEADER });
      if (tzRes.status === 429) {
        res.status(429).json({
          error: 'Google Maps Platform quota exceeded.',
          quotaExceeded: true,
        });
        return;
      }
      const tzData = (await tzRes.json().catch(() => ({}))) as {
        status?: string;
        timeZoneId?: string;
        timeZoneName?: string;
        rawOffset?: number;
        dstOffset?: number;
      };

      if (tzData.status === 'OVER_QUERY_LIMIT') {
        res.status(429).json({
          error: 'Google Maps Platform quota exceeded.',
          quotaExceeded: true,
        });
        return;
      }

      if (tzData.status === 'OK' && tzData.timeZoneId) {
        timeZoneId = tzData.timeZoneId;
        timeZoneName = tzData.timeZoneName || tzData.timeZoneId;
        rawOffsetSeconds = Number(tzData.rawOffset ?? 0);
        dstOffsetSeconds = Number(tzData.dstOffset ?? 0);
        timeSource = 'google-timezone';
        const localNow = new Date(
          Date.now() + (rawOffsetSeconds + dstOffsetSeconds) * 1000
        );
        const h = localNow.getUTCHours();
        isDaytime = h >= 6 && h < 19;
      }
    } catch {
      // Fallback remains solar estimate
    }

    // 2. Reverse Geocoding when place name wasn't provided (e.g. map click)
    if (!passedName) {
      try {
        const geoUrl = new URL('https://maps.googleapis.com/maps/api/geocode/json');
        geoUrl.searchParams.set('latlng', `${lat},${lng}`);
        geoUrl.searchParams.set('result_type', 'locality|administrative_area_level_1|country');
        geoUrl.searchParams.set('key', apiKey);
        geoUrl.searchParams.set('solution_id', 'gmp_mcp_codeassist_v1_aistudio');

        const geoRes = await fetch(geoUrl.toString(), { headers: SOLUTION_HEADER });
        if (geoRes.status === 429) {
          res.status(429).json({
            error: 'Google Maps Platform quota exceeded.',
            quotaExceeded: true,
          });
          return;
        }
        const geoData = (await geoRes.json().catch(() => ({}))) as {
          status?: string;
          results?: {
            formatted_address?: string;
            address_components?: { long_name: string; types: string[] }[];
          }[];
        };
        if (geoData.status === 'OK' && geoData.results?.[0]) {
          const first = geoData.results[0];
          formattedAddress = first.formatted_address || formattedAddress;
          const locality = first.address_components?.find((c) =>
            c.types.includes('locality')
          )?.long_name;
          const adminArea = first.address_components?.find((c) =>
            c.types.includes('administrative_area_level_1')
          )?.long_name;
          const countryComp = first.address_components?.find((c) =>
            c.types.includes('country')
          )?.long_name;
          country = countryComp || '';
          name = locality || adminArea || countryComp || formattedAddress;
        }
      } catch {
        // Keep coordinate fallback label
      }
    }

    // 3. Google Weather API currentConditions:lookup
    try {
      const weatherUrl = new URL(
        'https://weather.googleapis.com/v1/currentConditions:lookup'
      );
      weatherUrl.searchParams.set('key', apiKey);
      weatherUrl.searchParams.set('location.latitude', String(lat));
      weatherUrl.searchParams.set('location.longitude', String(lng));

      const wRes = await fetch(weatherUrl.toString(), { headers: SOLUTION_HEADER });
      if (wRes.status === 429) {
        res.status(429).json({
          error: 'Google Maps Platform quota exceeded.',
          quotaExceeded: true,
        });
        return;
      }
      if (wRes.ok) {
        const wData = (await wRes.json().catch(() => ({}))) as {
          timeZone?: { id?: string };
          isDaytime?: boolean;
          weatherCondition?: {
            type?: string;
            description?: { text?: string };
          };
          temperature?: { degrees?: number };
          feelsLikeTemperature?: { degrees?: number };
          relativeHumidity?: number;
          wind?: { speed?: { value?: number } };
        };

        if (wData.temperature?.degrees !== undefined) {
          temperatureC = Math.round(wData.temperature.degrees);
          feelsLikeC = Math.round(
            wData.feelsLikeTemperature?.degrees ?? wData.temperature.degrees
          );
          weatherLabel =
            wData.weatherCondition?.description?.text || weatherLabel;
          weatherType = wData.weatherCondition?.type || weatherType;
          humidityPercent = Number(wData.relativeHumidity ?? humidityPercent);
          windKmh = Math.round(Number(wData.wind?.speed?.value ?? windKmh));
          if (typeof wData.isDaytime === 'boolean') {
            isDaytime = wData.isDaytime;
          }
          if (timeSource !== 'google-timezone' && wData.timeZone?.id) {
            timeZoneId = wData.timeZone.id;
            timeZoneName = wData.timeZone.id;
            timeSource = 'google-timezone';
          }
          weatherSource = 'google-weather';
        }
      }
    } catch {
      // Climate estimate fallback stays active
    }
  }

  if (!country && formattedAddress.includes(',')) {
    const parts = formattedAddress.split(',').map((s) => s.trim());
    country = parts[parts.length - 1] || '';
  }

  res.json({
    name,
    formattedAddress,
    country,
    lat,
    lng,
    timeZoneId,
    timeZoneName,
    rawOffsetSeconds,
    dstOffsetSeconds,
    timeSource,
    temperatureC,
    feelsLikeC,
    weatherLabel,
    weatherType,
    humidityPercent,
    windKmh,
    isDaytime,
    weatherSource,
  });
});
