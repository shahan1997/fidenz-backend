export interface City {
  id: number;
  name: string;
  country: string;
}

export interface WeatherData {
  name: string;
  main: {
    temp: number;
    feels_like: number;
    humidity: number;
    pressure: number;
  };
  weather: Array<{
    main: string;
    description: string;
    icon: string;
  }>;
  wind: {
    speed: number;
  };
  sys: {
    country: string;
  };
}

export interface CachedWeather {
  data: WeatherData;
  timestamp: number;
}

export interface AuthUser {
  sub: string;
  email: string;
  email_verified: boolean;
}
