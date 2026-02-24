export type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext?: boolean;
  hasPrev?: boolean;
};

export type ApiSuccess<T> = {
  success: boolean;
  message: string;
  data: T;
};

export type ApiPaginated<T> = {
  success: boolean;
  message: string;
  data: T[];
  pagination: PaginationMeta;
};
