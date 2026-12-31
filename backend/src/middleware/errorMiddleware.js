export const notFoundHandler = (req, res, next) => {
  res.status(404).json({
    success: false,
    message: `API Endpoint Not Found: ${req.method} ${req.originalUrl}`
  });
};

export const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';

  // Handle Mongoose CastError (bad ObjectId)
  if (err.name === 'CastError' && err.kind === 'ObjectId') {
    statusCode = 400;
    message = `Invalid ID format: ${err.value}`;
  }

  // Handle Mongoose duplicate key error (E11000)
  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    message = `Duplicate value error: A record with that ${field} already exists.`;
  }

  // Handle Mongoose ValidationError
  if (err.name === 'ValidationError') {
    statusCode = 400;
    const errors = Object.values(err.errors || {}).map(e => e.message);
    message = `Validation Error: ${errors.join(', ')}`;
  }

  // Handle JSON parse error
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    message = 'Malformed JSON in request body';
  }

  // Handle MongoDB connection / authentication errors without leaking credentials
  const isMongoConnError =
    err.code === 'DB_CONNECTION_ERROR' ||
    err.name === 'MongoNetworkError' ||
    err.name === 'MongoServerSelectionError' ||
    err.name === 'MongooseServerSelectionError' ||
    (err.name === 'MongoServerError' && err.code === 8000);

  if (isMongoConnError) {
    statusCode = 503;
    message = 'Database service is temporarily unavailable. Please try again shortly.';
  }

  const isProduction = process.env.NODE_ENV === 'production';

  if (statusCode >= 500) {
    console.error(`[API Error] ${req.method} ${req.originalUrl} -> ${statusCode}:`, err.message);
  }

  res.status(statusCode).json({
    success: false,
    ...(isMongoConnError ? { code: 'DB_CONNECTION_ERROR' } : {}),
    message: isProduction && statusCode === 500 ? 'Internal Server Error' : message,
    ...(isProduction ? {} : { stack: err.stack })
  });
};
