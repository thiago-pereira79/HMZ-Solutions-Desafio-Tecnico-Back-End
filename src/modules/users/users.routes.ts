import { Router } from 'express';
import { authenticateAdmin } from '../../middlewares/authenticate-admin.js';
import { validateBody, validateParams, validateQuery } from '../../middlewares/validate.js';
import { deleteUser, getUser, listUsers, updateUser } from './users.controller.js';
import { listUsersQuerySchema, updateUserSchema, userIdSchema } from './users.schema.js';

export const usersRoutes = Router();

usersRoutes.use(authenticateAdmin);
usersRoutes.get('/', validateQuery(listUsersQuerySchema), listUsers);
usersRoutes.get('/:id', validateParams(userIdSchema), getUser);
usersRoutes.put('/:id', validateParams(userIdSchema), validateBody(updateUserSchema), updateUser);
usersRoutes.delete('/:id', validateParams(userIdSchema), deleteUser);
