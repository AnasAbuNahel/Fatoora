import { useQuery } from "@tanstack/react-query";
import { api, ApiError } from "./api";
import type { Customer, Org, Page, Product } from "./types";

export function useOrg() {
  return useQuery({
    queryKey: ["org"],
    queryFn: async () => {
      try {
        return await api<Org>("/org/");
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) return null;
        throw err;
      }
    },
  });
}

const ALL = "?page_size=200";
export const useCustomers = () => useQuery({ queryKey: ["customers"], queryFn: () => api<Page<Customer>>(`/customers/${ALL}`) });
export const useProducts = () => useQuery({ queryKey: ["products"], queryFn: () => api<Page<Product>>(`/products/${ALL}`) });
