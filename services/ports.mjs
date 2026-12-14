export function servicePorts(value = process.env.GALLERY_PORT ?? 3210) {
  const base = Number(value);
  if (!Number.isInteger(base) || base < 1024 || base > 65529) {
    throw new Error("Choose a gateway port between 1024 and 65529.");
  }
  return {
    gateway: base,
    frontend: base + 1,
    portfolio: base + 2,
    website: base + 3,
    preview: base + 4,
    monitoring: base + 5,
    discovery: base + 6,
  };
}

export function localOrigin(port) {
  return "http://127.0.0.1:" + port;
}
