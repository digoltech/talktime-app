import { Router } from 'express';

import {
  addUser,
  updateUser,
  deleteUser,
  exportUsers,
  permanentlyDeleteUser,
  getMyProfile,
  updateMyProfile,
  getAllUsers,
  getUserById,
  getUserByStore,
  getAllDeactivatedUsers,
  getUsersByStoreId,
  reactivateUser,
} from '../controllers/userController';
import { authenticate, authorize } from '../middlewares/auth';
import { validateRequest } from '../middlewares/validateRequest';
import {
  addUserBodySchema,
  updateUserBodySchema,
  updateUserParamsSchema,
  updateMyProfileBodySchema,
  deleteUserParamsSchema,
  getAllUsersQuerySchema,
  getUserByIdParamsSchema,
  getUserByStoreQuerySchema,
  getUserByStoreIdParamsSchema,
  exportUsersSchema,
} from '../schemas/userSchema';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorize(['ADMIN']),
  validateRequest({ query: getAllUsersQuerySchema }),
  getAllUsers
);

router.post(
  '/export',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ body: exportUsersSchema }),
  exportUsers
);

router.post(
  '/add',
  authorize(['ADMIN', 'STORE_MANAGER']),
  validateRequest({ body: addUserBodySchema }),
  addUser
);

router.get('/me', authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']), getMyProfile);

router.patch(
  '/me',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ body: updateMyProfileBodySchema }),
  updateMyProfile
);

router.put(
  '/reactivate/:id',
  authorize(['ADMIN', 'STORE_MANAGER']),
  validateRequest({ params: updateUserParamsSchema }),
  reactivateUser
);

router.get('/deactivated', authorize(['ADMIN']), getAllDeactivatedUsers);

router.get(
  '/store',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ query: getUserByStoreQuerySchema }),
  getUserByStore
);

router.get(
  '/store/:id',
  authorize(['ADMIN', 'STORE_MANAGER']),
  validateRequest({ params: getUserByStoreIdParamsSchema }),
  getUsersByStoreId
);

router.put(
  '/:id',
  authorize(['ADMIN', 'STORE_MANAGER']),
  validateRequest({
    body: updateUserBodySchema,
    params: updateUserParamsSchema,
  }),
  updateUser
);

router.delete(
  '/:id',
  authorize(['ADMIN', 'STORE_MANAGER']),
  validateRequest({ params: deleteUserParamsSchema }),
  deleteUser
);

router.delete(
  '/permanently/:id',
  authorize(['ADMIN', 'STORE_MANAGER']),
  validateRequest({ params: deleteUserParamsSchema }),
  permanentlyDeleteUser
);

router.get(
  '/:id',
  authorize(['ADMIN', 'STORE_MANAGER']),
  validateRequest({ params: getUserByIdParamsSchema }),
  getUserById
);

export default router;
