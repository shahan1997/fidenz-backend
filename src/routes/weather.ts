import { Router, type Request, type Response } from "express";
import { verifyTokenMiddleware } from "../middleware/auth.js";
import { cache } from "../utils/cache.js";
import { getCities, getCityById } from "../utils/cities.js";
import type { WeatherData } from "../types/index.js";

const router = Router();

const OPENWEATHER_BASE_URL = "https://api.openweathermap.org/data/2.5/weather";

//! Get all cities
router.get("/cities", verifyTokenMiddleware, (req: Request, res: Response) => {
  try {
    const cities = getCities();
    res.json(cities);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch cities" });
  }
});

//! Get weather for all cities
router.get(
  "/weather/all",
  verifyTokenMiddleware,
  async (req: Request, res: Response) => {
    try {
      const cities = getCities();
      const weatherPromises = cities.map(async (city) => {
        const cacheKey = `weather_${city.id}`;

        let weatherData = cache.get<WeatherData>(cacheKey);

        if (!weatherData) {
          try {
            const response = await fetch(
              `${OPENWEATHER_BASE_URL}?id=${city.id}&appid=${process.env.OPENWEATHER_API_KEY}&units=metric`
            );

            if (response.ok) {
              weatherData = (await response.json()) as WeatherData;
              cache.set(cacheKey, weatherData);
            }
          } catch (error) {
            console.error(
              `Failed to fetch weather for city ${city.id}:`,
              error
            );
          }
        }

        return {
          city,
          weather: weatherData || null,
        };
      });

      const results = await Promise.all(weatherPromises);
      res.json(results);
    } catch (error) {
      console.error("Weather fetch error:", error);
      res.status(500).json({ error: "Failed to fetch weather data" });
    }
  }
);

// Get weather by ID
router.get(
  "/weather/:cityId",
  verifyTokenMiddleware,
  async (req: Request, res: Response) => {
    try {
      const { cityId } = req.params;
      const cacheKey = `weather_${cityId}`;

      const cachedData = cache.get<WeatherData>(cacheKey);
      console.log("cachedData");
      console.log(cachedData);
      if (cachedData) {
        return res.json({ data: cachedData, cached: true });
      }
      console.log("cachedData @@@@@@@@@@");
      const city = getCityById(Number.parseInt(cityId));
      if (!city) {
        return res.status(404).json({ error: "City not found" });
      }

      const response = await fetch(
        `${OPENWEATHER_BASE_URL}?id=${cityId}&appid=${process.env.OPENWEATHER_API_KEY}&units=metric`
      );

      if (!response.ok) {
        return res
          .status(response.status)
          .json({ error: "Failed to fetch weather data" });
      }

      const weatherData: WeatherData = (await response.json()) as WeatherData;

      cache.set(cacheKey, weatherData);
      console.log("cachedData ##############");

      res.json({ data: weatherData, cached: false });
    } catch (error) {
      console.error("Weather fetch error:", error);
      res.status(500).json({ error: "Failed to fetch weather data" });
    }
  }
);

export default router;
