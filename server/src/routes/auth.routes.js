/**
 * Express router definitions for authentication endpoints.
 */

import { Router } from 'express';
import * as controller from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireDatabase } from '../middleware/requireDatabase.js';
import { validateBody } from '../middleware/validate.js';
import { googleAuthSchema, loginSchema, registerSchema } from '../schemas/auth.schema.js';

export const authRouter = Router();

authRouter.get('/config', controller.getConfig);
authRouter.post('/register', requireDatabase, validateBody(registerSchema), controller.register);
authRouter.post('/login', requireDatabase, validateBody(loginSchema), controller.login);
authRouter.post('/google', requireDatabase, validateBody(googleAuthSchema), controller.google);
authRouter.get('/me', requireDatabase, requireAuth, controller.me);
authRouter.post('/logout', controller.logout);
