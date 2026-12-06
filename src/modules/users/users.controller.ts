import type { RequestHandler } from 'express';
import { UsersService } from './users.service.js';
import type { ListUsersQuery, UpdateUserInput } from './users.schema.js';

const usersService = new UsersService();

export const listUsers: RequestHandler = async (req, res) => {
  const result = await usersService.list(res.locals['validatedQuery'] as ListUsersQuery);
  res.status(200).json(result);
};

export const getUser: RequestHandler = async (req, res) => {
  const result = await usersService.getById(Number(req.params['id']));
  res.status(200).json(result);
};

export const updateUser: RequestHandler = async (req, res) => {
  const result = await usersService.update(Number(req.params['id']), req.body as UpdateUserInput);
  res.status(200).json(result);
};

export const deleteUser: RequestHandler = async (req, res) => {
  await usersService.delete(Number(req.params['id']), res.locals['authUserId'] as number);
  res.status(204).end();
};
