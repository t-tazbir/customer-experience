import type { Pool, RowDataPacket, ResultSetHeader } from 'mysql2/promise';

export interface CategoryData { id: number; name: string; description: string | null; isActive: boolean; subcategories: SubcategoryData[]; }
export interface SubcategoryData { id: number; categoryId: number; name: string; description: string | null; isActive: boolean; }
interface CategoryRow extends RowDataPacket { id: number; name: string; description: string | null; is_active: number; }
interface SubcategoryRow extends RowDataPacket { id: number; category_id: number; name: string; description: string | null; is_active: number; }

export class CategoryRepository {
  constructor(private readonly pool: Pool) {}
  async list(): Promise<CategoryData[]> {
    const [categories] = await this.pool.execute<CategoryRow[]>('SELECT id, name, description, is_active FROM issue_categories ORDER BY name');
    const [subcategories] = await this.pool.execute<SubcategoryRow[]>('SELECT id, category_id, name, description, is_active FROM issue_subcategories ORDER BY name');
    return categories.map((category) => ({ id: category.id, name: category.name, description: category.description,
      isActive: Boolean(category.is_active), subcategories: subcategories.filter((item) => item.category_id === category.id)
        .map((item) => ({ id: item.id, categoryId: item.category_id, name: item.name, description: item.description, isActive: Boolean(item.is_active) })) }));
  }
  async saveCategory(id: number | null, input: { name: string; description: string | null }) {
    if (id === null) {
      const [result] = await this.pool.execute<ResultSetHeader>('INSERT INTO issue_categories (name, description) VALUES (?, ?)', [input.name, input.description]);
      return result.insertId;
    }
    const [result] = await this.pool.execute<ResultSetHeader>('UPDATE issue_categories SET name = ?, description = ? WHERE id = ?', [input.name, input.description, id]);
    if(result.affectedRows)return id;
    const [rows]=await this.pool.execute<RowDataPacket[]>('SELECT id FROM issue_categories WHERE id=?',[id]);return rows.length?id:null;
  }
  async setCategoryActive(id: number, active: boolean) {
    const [result] = await this.pool.execute<ResultSetHeader>('UPDATE issue_categories SET is_active = ? WHERE id = ?', [active, id]);
    if(result.affectedRows)return true;const [rows]=await this.pool.execute<RowDataPacket[]>('SELECT id FROM issue_categories WHERE id=?',[id]);return rows.length>0;
  }
  async saveSubcategory(id: number | null, input: { categoryId: number; name: string; description: string | null }) {
    if (id === null) {
      const [result] = await this.pool.execute<ResultSetHeader>('INSERT INTO issue_subcategories (category_id, name, description) VALUES (?, ?, ?)', [input.categoryId, input.name, input.description]);
      return result.insertId;
    }
    const [result] = await this.pool.execute<ResultSetHeader>('UPDATE issue_subcategories SET category_id = ?, name = ?, description = ? WHERE id = ?', [input.categoryId, input.name, input.description, id]);
    if(result.affectedRows)return id;
    const [rows]=await this.pool.execute<RowDataPacket[]>('SELECT id FROM issue_subcategories WHERE id=?',[id]);return rows.length?id:null;
  }
  async setSubcategoryActive(id: number, active: boolean) {
    const [result] = await this.pool.execute<ResultSetHeader>('UPDATE issue_subcategories SET is_active = ? WHERE id = ?', [active, id]);
    if(result.affectedRows)return true;const [rows]=await this.pool.execute<RowDataPacket[]>('SELECT id FROM issue_subcategories WHERE id=?',[id]);return rows.length>0;
  }
}
