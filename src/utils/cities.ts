import fs from "fs";
import path from "path";
import type { City } from "../types/index.js";

const citiesFilePath = path.resolve("data/cities.json");

const fileContent = fs.readFileSync(citiesFilePath, "utf8");
const jsonData = JSON.parse(fileContent);

export const citiesData: City[] = jsonData.List.map((item: any) => ({
  id: Number(item.CityCode),
  name: item.CityName,
  country: item.Status || "Unknown",
}));

export function getCities(): City[] {
  console.log("@@@@@@@@@@");
  console.log(citiesData);
  return citiesData;
}

export function getCityById(id: number): City | undefined {
  return citiesData.find((city) => city.id === id);
}
