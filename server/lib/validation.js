const { AppError } = require('./errors');

function requireString(value, fieldName, minimumLength = 1) {
  if (typeof value !== 'string' || value.trim().length < minimumLength) {
    throw AppError.badRequest(`${fieldName} must be a string with at least ${minimumLength} characters`);
  }

  return value.trim();
}

function optionalNumber(value, fieldName, fallback) {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw AppError.badRequest(`${fieldName} must be a number`);
  }

  return parsed;
}

function optionalBoolean(value, fallback) {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }

  if (typeof value === 'boolean') {
    return value;
  }

  if (value === 'true') {
    return true;
  }

  if (value === 'false') {
    return false;
  }

  return fallback;
}

module.exports = {
  requireString,
  optionalNumber,
  optionalBoolean
};