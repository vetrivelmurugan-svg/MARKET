export const validateBody = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const issues = result.error.issues || [];
    return res.status(400).json({
      success: false,
      message: 'Validation failed. Please check your input values.',
      errors: issues.map((issue) => ({
        field: (issue.path || []).join('.'),
        message: issue.message,
      })),
    });
  }
  req.validatedBody = result.data;
  return next();
};

