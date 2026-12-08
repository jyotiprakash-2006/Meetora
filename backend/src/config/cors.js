const localOrigins = [
  "http://localhost:5173",
  "http://localhost:3000",
  "http://10.193.99.171:5173",
  "http://10.193.99.171:3000",
];

const normalizeOrigin = (url) => url.trim().replace(/\/+$/, "");

const getAllowedOrigins = () => {
  const envOrigins = [process.env.FRONTEND_URL, process.env.CORS_ORIGINS]
    .filter(Boolean)
    .flatMap((value) => value.split(","))
    .map(normalizeOrigin)
    .filter(Boolean);

  return Array.from(new Set([...localOrigins, ...envOrigins]));
};

const corsOriginValidator = (origin, callback) => {
  if (!origin) {
    return callback(null, true);
  }

  const normalizedOrigin = normalizeOrigin(origin);
  if (getAllowedOrigins().includes(normalizedOrigin)) {
    return callback(null, true);
  }

  return callback(new Error("CORS: Origin not allowed"));
};

const corsOptions = {
  origin: corsOriginValidator,
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  optionsSuccessStatus: 204,
};

export { localOrigins, getAllowedOrigins, corsOriginValidator, corsOptions };
