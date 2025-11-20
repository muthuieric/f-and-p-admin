import { useAuth } from "@clerk/nextjs";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export function useApiClient() {
  const { getToken } = useAuth();

  const request = async <T>(endpoint: string, options: RequestInit = {}): Promise<T> => {
    const token = await getToken();

    const headers = {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers,
    };

    // Handle leading slash in endpoint
    const url = `${BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;

    const response = await fetch(url, { ...options, headers });

    if (!response.ok) {
      // Try to parse error message
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Request failed: ${response.status}`);
    }

    // Handle empty responses (like 204 No Content)
    if (response.status === 204) return {} as T;

    return response.json();
  };

  return {
    get: <T>(url: string) => request<T>(url, { method: "GET" }),
    post: <T>(url: string, body: any) => request<T>(url, { method: "POST", body: JSON.stringify(body) }),
    put: <T>(url: string, body: any) => request<T>(url, { method: "PUT", body: JSON.stringify(body) }),
    delete: <T>(url: string) => request<T>(url, { method: "DELETE" }),
  };
}