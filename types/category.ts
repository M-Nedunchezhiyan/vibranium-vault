export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  isDefault: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface CreateCategoryDTO {
  name: string;
  icon: string;
  color: string;
}

export interface UpdateCategoryDTO {
  name?: string;
  icon?: string;
  color?: string;
  sortOrder?: number;
}

export interface CategoryWithCount extends Category {
  passwordCount: number;
}
