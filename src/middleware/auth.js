import jwt from 'jsonwebtoken';

export function requireAuth(requiredRoles = []) {
  return (req, res, next) => {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader?.startsWith('Bearer ')
        ? authHeader.split(' ')[1]
        : null;

      if (!token) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const payload = jwt.verify(token, process.env.JWT_SECRET || 'secret');
      req.user = payload;

      if (
        requiredRoles.length > 0 &&
        !requiredRoles.includes(req.user.role || '')
      ) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      return next();
    } catch (err) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
  };
}








