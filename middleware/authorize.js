
export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        message: "Authentication required.",
      });
    }

    const userRole = req.user.role?.toLowerCase();

    const normalizedRoles = allowedRoles.map((role) =>
      role.toLowerCase()
    );

    if (!normalizedRoles.includes(userRole)) {
      return res.status(403).json({
        message: "You are not authorized to perform this action.",
      });
    }

    next();
  };
}
