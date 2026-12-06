import type { RequestHandler } from 'express';
import { AuthService } from './auth.service.js';

const authService = new AuthService();

export const login: RequestHandler = async (req, res) => {
  const result = await authService.login(req.body);
  res.status(200).json(result);
};
