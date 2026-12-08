import { HttpError } from '../../utils/http-error';
import type { CategoryRepository } from './category.repository';

export class CategoryService {
  constructor(private readonly repository: CategoryRepository) {}
  list() { return this.repository.list(); }
  async saveCategory(id: number | null, input: { name: string; description: string | null }) {
    const result=await this.repository.saveCategory(id, { ...input, name: input.name.trim() });
    if(id!==null&&result===null)throw new HttpError(404,'Category not found');
    return result;
  }
  async setCategoryActive(id: number, active: boolean) {
    if (!await this.repository.setCategoryActive(id, active)) throw new HttpError(404, 'Category not found');
  }
  async saveSubcategory(id: number | null, input: { categoryId: number; name: string; description: string | null }) {
    const result=await this.repository.saveSubcategory(id, { ...input, name: input.name.trim() });
    if(id!==null&&result===null)throw new HttpError(404,'Subcategory not found');
    return result;
  }
  async setSubcategoryActive(id: number, active: boolean) {
    if (!await this.repository.setSubcategoryActive(id, active)) throw new HttpError(404, 'Subcategory not found');
  }
}
