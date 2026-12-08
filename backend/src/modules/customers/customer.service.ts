import { HttpError } from '../../utils/http-error';
import type { CustomerInput, CustomerRepository } from './customer.repository';

export class CustomerService {
  constructor(private readonly repository: CustomerRepository) {}
  list(search?: string) { return this.repository.list(search?.trim()); }
  async get(id: number) {
    const customer = await this.repository.get(id);
    if (!customer) throw new HttpError(404, 'Customer not found');
    return customer;
  }
  async create(input: CustomerInput) {
    await this.ensureMobileUnique(input.mobile);
    return this.repository.create(input);
  }
  async update(id: number, input: CustomerInput) {
    await this.ensureMobileUnique(input.mobile, id);
    const customer = await this.repository.update(id, input);
    if (!customer) throw new HttpError(404, 'Customer not found');
    return customer;
  }
  private async ensureMobileUnique(mobile: string, exceptId?: number) {
    if (await this.repository.mobileExists(mobile, exceptId)) throw new HttpError(409, 'A customer with this mobile number already exists');
  }
}
