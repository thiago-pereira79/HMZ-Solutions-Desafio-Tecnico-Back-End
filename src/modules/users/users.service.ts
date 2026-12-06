import { Prisma, type User } from '../../generated/prisma/client.js';
import { AppError } from '../../errors/app-error.js';
import { prisma } from '../../database/client.js';
import type { ListUsersQuery, UpdateUserInput } from './users.schema.js';

const publicUserSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  avatar: true,
} satisfies Prisma.UserSelect;

type PublicUser = Pick<User, 'id' | 'email' | 'firstName' | 'lastName' | 'avatar'>;

function toPublicUser(user: PublicUser) {
  return {
    id: user.id,
    email: user.email,
    first_name: user.firstName,
    last_name: user.lastName,
    avatar: user.avatar,
  };
}

export class UsersService {
  async list(query: ListUsersQuery) {
    const { page, per_page: perPage } = query;
    const [total, users] = await prisma.$transaction(
      async (transaction) =>
        Promise.all([
          transaction.user.count(),
          transaction.user.findMany({
            select: publicUserSelect,
            orderBy: { id: 'asc' },
            skip: (page - 1) * perPage,
            take: perPage,
          }),
        ]),
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );

    return {
      page,
      per_page: perPage,
      total,
      total_pages: Math.ceil(total / perPage),
      data: users.map(toPublicUser),
    };
  }

  async getById(id: number) {
    const user = await prisma.user.findUnique({ where: { id }, select: publicUserSelect });
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'Usuário não encontrado.');
    return { data: toPublicUser(user) };
  }

  async update(id: number, input: UpdateUserInput) {
    const data: Prisma.UserUpdateInput = {};
    if (input.first_name !== undefined) data.firstName = input.first_name;
    if (input.last_name !== undefined) data.lastName = input.last_name;
    if (input.email !== undefined) data.email = input.email;
    if (input.avatar !== undefined) data.avatar = input.avatar;

    try {
      const user = await prisma.user.update({
        where: { id },
        data,
        select: publicUserSelect,
      });
      return { data: toPublicUser(user) };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new AppError(404, 'USER_NOT_FOUND', 'Usuário não encontrado.');
      }
      throw error;
    }
  }

  async delete(id: number, authenticatedUserId: number) {
    if (id === authenticatedUserId) {
      throw new AppError(403, 'SELF_DELETE_FORBIDDEN', 'Não é permitido excluir a própria conta.');
    }

    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, isProtected: true },
    });
    if (!target) throw new AppError(404, 'USER_NOT_FOUND', 'Usuário não encontrado.');
    if (target.isProtected) {
      throw new AppError(
        403,
        'PROTECTED_USER',
        'A conta administrativa principal não pode ser excluída.',
      );
    }

    await prisma.user.delete({ where: { id } });
  }
}
