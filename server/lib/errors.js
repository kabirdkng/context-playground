class AppError extends Error {
  constructor(message, statusCode = 500, details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
  }

  static badRequest(message, details) {
    return new AppError(message, 400, details);
  }

  static notFound(message, details) {
    return new AppError(message, 404, details);
  }

  static serviceUnavailable(message, details) {
    return new AppError(message, 503, details);
  }

  static from(error) {
    if (error instanceof AppError) {
      return error;
    }

    if (error && error.name === 'MulterError') {
      return AppError.badRequest(error.message);
    }

    return new AppError(error?.message || 'Internal Server Error', 500);
  }
}

module.exports = { AppError };