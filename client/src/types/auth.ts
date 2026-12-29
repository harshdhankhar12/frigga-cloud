export interface UserDto {
  id: string;
  name: string;
  email: string;
  role: 'member' | 'admin';
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: UserDto;
}

export interface ApiErrorPayload {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Array<{ path?: string; message?: string }> | Record<string, unknown>;
  };
}

export interface ApiSuccessPayload<T> {
  success: true;
  data: T;
}
