function errorHandler(error, req, res, next) {
  console.error(error);
  if (error.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ message: 'Uploaded file is too large' });
  }
  return res.status(error.status || 500).json({
    message: error.message || 'Something went wrong'
  });
}

module.exports = errorHandler;
