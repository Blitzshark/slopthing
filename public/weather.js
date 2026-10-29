const climates = {
  training: [85, 12, 3],
  depot: [75, 15, 10],
  courtyard: [85, 12, 3],
  foundry: [70, 18, 12],
};
export function chooseWeather(map, roll = Math.random()) {
  const weights = climates[map] || climates.depot,
    n = Math.max(0, Math.min(0.999999, roll)) * 100;
  if (n < weights[0])
    return {
      kind: "sunny",
      label: "SUNNY",
      cloudCover: 0.26,
      daylight: 1,
      fog: 145,
      rain: 0,
    };
  if (n < weights[0] + weights[1])
    return {
      kind: "overcast",
      label: "OVERCAST",
      cloudCover: 0.72,
      daylight: 0.74,
      fog: 115,
      rain: 0,
    };
  return map === "courtyard"
    ? {
        kind: "dust",
        label: "LIGHT DUST",
        cloudCover: 0.42,
        daylight: 0.85,
        fog: 90,
        rain: 0,
      }
    : {
        kind: "rain",
        label: "RAIN",
        cloudCover: 0.95,
        daylight: 0.55,
        fog: 100,
        rain: 1,
      };
}
